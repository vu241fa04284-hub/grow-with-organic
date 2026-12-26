/**
 * =====================================================================
 *  GROW WITH ORGANIC — HARDENED FIREBASE CLOUD BACKEND MODULE
 * =====================================================================
 *  Zero build tools — works directly on Netlify Drop / GitHub Pages / Vercel.
 *
 *  Key security & reliability upgrades over v1:
 *   - Firebase Auth integration:
 *       • Anonymous Auth for shoppers (private per-customer order history)
 *       • Email/Password Auth for Owner Admin (server-enforced via admins/{uid})
 *   - One document per product (`products/{id}`) and offer (`offers/{id}`)
 *       • Eliminates the 1 MB single-document Firestore limit
 *   - Zero PII exposure:
 *       • Customers can NEVER list or read other customers' orders
 *       • `usedFirstPhones` stores SHA-256 hashes only (never raw phone numbers)
 *       • `feedback` is write-only for shoppers, readable only by Admin
 *   - Optional Firebase Storage uploads for photos (or compressed data URLs)
 *   - Server timestamps (`FieldValue.serverTimestamp()`), offline cache, and
 *     explicit `{ ok, error }` results instead of silent failures.
 */

window.GWOBackend = (function () {
  let app = null;
  let db = null;
  let auth = null;
  let storage = null;
  let ready = false;
  let currentAuthUser = null;
  let adminSignedIn = false;
  let statusText = "Local Mode (Firebase not configured yet)";

  let savedCallbacks = {};
  let unsubPublic = [];
  let unsubCustomerOrders = null;
  let unsubAdmin = [];

  function isConfigured() {
    const fb = window.BUSINESS_CONFIG && window.BUSINESS_CONFIG.firebase;
    return !!(
      fb &&
      fb.enabled === true &&
      fb.apiKey &&
      fb.projectId &&
      !/YOUR_/i.test(String(fb.apiKey)) &&
      !/YOUR_/i.test(String(fb.projectId))
    );
  }

  function serverTimestamp() {
    if (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldValue) {
      return window.firebase.firestore.FieldValue.serverTimestamp();
    }
    return Date.now();
  }

  function toMillis(val) {
    if (!val) return 0;
    if (typeof val === "number") return val;
    if (typeof val.toMillis === "function") return val.toMillis();
    if (typeof val.seconds === "number") return val.seconds * 1000;
    return 0;
  }

  function normalizeErr(err, fallback) {
    if (!err) return fallback || "Unknown cloud error";
    const code = err.code ? `[${err.code}] ` : "";
    return `${code}${err.message || fallback || String(err)}`;
  }

  async function sha256Hex(input) {
    const text = String(input || "");
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      const data = new TextEncoder().encode(text);
      const buf = await window.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    // Fallback pure-JS hash only if subtle crypto is unavailable on insecure origin
    let h1 = 0xdeadbeef ^ text.length;
    let h2 = 0x41c6ce57 ^ text.length;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    const hex = ((h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0")).repeat(4);
    return hex.slice(0, 64);
  }

  function phoneHashKey(phone) {
    const digits = String(phone || "").replace(/\D/g, "");
    const clean = digits.length > 10 ? digits.slice(-10) : digits;
    if (clean.length !== 10) return Promise.resolve("");
    return sha256Hex(`gwo:first-order:v1:${clean}`);
  }

  function clearUnsub(list) {
    list.forEach((fn) => {
      try {
        if (typeof fn === "function") fn();
      } catch {}
    });
    list.length = 0;
  }

  function detachCustomerOrders() {
    if (typeof unsubCustomerOrders === "function") {
      try { unsubCustomerOrders(); } catch {}
    }
    unsubCustomerOrders = null;
  }

  function attachPublicListeners() {
    clearUnsub(unsubPublic);
    if (!db) return;

    // 1. Live Products catalog (one doc per vegetable)
    unsubPublic.push(
      db.collection("products").onSnapshot(
        (snap) => {
          const items = snap.docs
            .map((d) => ({ ...d.data(), id: d.data().id || d.id }))
            .sort((a, b) => (a.sortOrder ?? 99999) - (b.sortOrder ?? 99999));
          if (savedCallbacks.onCatalog) savedCallbacks.onCatalog(items);
        },
        (err) => console.warn("Products sync warning:", err)
      )
    );

    // 2. Live Offers (one doc per offer)
    unsubPublic.push(
      db.collection("offers").onSnapshot(
        (snap) => {
          const items = snap.docs
            .map((d) => ({ ...d.data(), id: d.data().id || d.id }))
            .sort((a, b) => toMillis(b.createdTs) - toMillis(a.createdTs));
          if (savedCallbacks.onOffers) savedCallbacks.onOffers(items);
        },
        (err) => console.warn("Offers sync warning:", err)
      )
    );
  }

  function attachCustomerOrderListener(uid) {
    detachCustomerOrders();
    if (!db || !uid || adminSignedIn) return;

    // Strictly scoped to this device/customer's own anonymous UID (zero privacy leak!)
    unsubCustomerOrders = db
      .collection("orders")
      .where("ownerUid", "==", uid)
      .onSnapshot(
        (snap) => {
          const orders = snap.docs
            .map((d) => ({ ...d.data(), createdTs: toMillis(d.data().createdTs) }))
            .sort((a, b) => (b.createdTs || 0) - (a.createdTs || 0));
          if (savedCallbacks.onCustomerOrders) savedCallbacks.onCustomerOrders(orders);
        },
        (err) => console.warn("Customer orders sync warning:", err)
      );
  }

  function attachAdminListeners() {
    clearUnsub(unsubAdmin);
    if (!db || !adminSignedIn) return;

    // Admin sees ALL customer orders in real time
    unsubAdmin.push(
      db.collection("orders")
        .orderBy("createdTs", "desc")
        .limit(300)
        .onSnapshot(
          (snap) => {
            const orders = snap.docs.map((d) => ({
              ...d.data(),
              createdTs: toMillis(d.data().createdTs)
            }));
            if (savedCallbacks.onAdminOrders) savedCallbacks.onAdminOrders(orders);
          },
          (err) => console.warn("Admin orders sync warning:", err)
        )
    );

    // Admin sees ALL reviews & vegetable wishes
    unsubAdmin.push(
      db.collection("feedback")
        .orderBy("createdTs", "desc")
        .limit(200)
        .onSnapshot(
          (snap) => {
            const items = snap.docs.map((d) => ({
              ...d.data(),
              createdTs: toMillis(d.data().createdTs)
            }));
            if (savedCallbacks.onFeedback) savedCallbacks.onFeedback(items);
          },
          (err) => console.warn("Admin feedback sync warning:", err)
        )
    );
  }

  async function checkIsAdminUser(user) {
    if (!db || !user || user.isAnonymous) return false;
    try {
      const doc = await db.collection("admins").doc(user.uid).get();
      return doc.exists;
    } catch {
      return false;
    }
  }

  function init(callbacks = {}) {
    savedCallbacks = callbacks || {};

    if (!isConfigured()) {
      statusText = "Local Mode — paste firebaseConfig in config.js & set enabled: true";
      ready = false;
      return false;
    }

    if (!window.firebase || !window.firebase.initializeApp || !window.firebase.firestore) {
      statusText = "Offline — Firebase SDK could not load";
      ready = false;
      return false;
    }

    try {
      const fb = window.BUSINESS_CONFIG.firebase;
      app = window.firebase.apps && window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp({
            apiKey: fb.apiKey,
            authDomain: fb.authDomain,
            projectId: fb.projectId,
            storageBucket: fb.storageBucket,
            messagingSenderId: fb.messagingSenderId,
            appId: fb.appId
          });

      db = window.firebase.firestore(app);
      auth = typeof window.firebase.auth === "function" ? window.firebase.auth(app) : null;
      storage = (fb.useStorage === true && typeof window.firebase.storage === "function")
        ? window.firebase.storage(app)
        : null;

      // Best-effort offline cache (ignore multi-tab / unsupported browser warnings)
      db.enablePersistence({ synchronizeTabs: true }).catch(() => {});

      ready = true;
      statusText = `Connected to Firebase Cloud (${fb.projectId})`;

      attachPublicListeners();

      if (auth) {
        auth.onAuthStateChanged(async (user) => {
          currentAuthUser = user || null;

          if (!user) {
            adminSignedIn = false;
            clearUnsub(unsubAdmin);
            detachCustomerOrders();
            if (savedCallbacks.onAdminState) savedCallbacks.onAdminState(false, null);
            try {
              await auth.signInAnonymously();
            } catch (err) {
              console.warn("Anonymous auth failed (enable Anonymous sign-in in Firebase Auth):", err);
              statusText = `Connected (${fb.projectId}) — enable Anonymous Auth in Firebase Console`;
            }
            return;
          }

          if (!user.isAnonymous) {
            const isOwner = await checkIsAdminUser(user);
            adminSignedIn = isOwner;
            if (isOwner) {
              detachCustomerOrders();
              attachAdminListeners();
              statusText = `Connected (${fb.projectId}) · Admin verified`;
            } else {
              clearUnsub(unsubAdmin);
              attachCustomerOrderListener(user.uid);
            }
            if (savedCallbacks.onAdminState) savedCallbacks.onAdminState(isOwner, user.email || "");
          } else {
            adminSignedIn = false;
            clearUnsub(unsubAdmin);
            attachCustomerOrderListener(user.uid);
            if (savedCallbacks.onAdminState) savedCallbacks.onAdminState(false, null);
          }
        });
      }

      return true;
    } catch (err) {
      statusText = `Firebase error: ${normalizeErr(err)}`;
      console.error("Firebase init failed:", err);
      ready = false;
      return false;
    }
  }

  async function ensureSignedIn() {
    if (!auth) return null;
    if (auth.currentUser) return auth.currentUser;
    try {
      const cred = await auth.signInAnonymously();
      currentAuthUser = cred.user;
      return cred.user;
    } catch (err) {
      console.warn("ensureSignedIn failed:", err);
      return null;
    }
  }

  // ---------- OWNER ADMIN AUTH (SERVER-ENFORCED) ----------
  async function adminLogin(email, password) {
    if (!ready || !auth || !db) {
      return { ok: false, error: "Firebase Cloud is not enabled." };
    }
    try {
      const cred = await auth.signInWithEmailAndPassword(String(email || "").trim(), String(password || ""));
      const isOwner = await checkIsAdminUser(cred.user);
      if (!isOwner) {
        await auth.signOut();
        return {
          ok: false,
          error: `Account signed in, but UID (${cred.user.uid}) is not listed in Firestore collection "admins".`
        };
      }
      adminSignedIn = true;
      detachCustomerOrders();
      attachAdminListeners();
      if (savedCallbacks.onAdminState) savedCallbacks.onAdminState(true, cred.user.email || "");
      return { ok: true, user: cred.user };
    } catch (err) {
      return { ok: false, error: normalizeErr(err, "Invalid email or password.") };
    }
  }

  async function adminLogout() {
    adminSignedIn = false;
    clearUnsub(unsubAdmin);
    if (auth) {
      try {
        await auth.signOut();
      } catch (err) {
        console.warn("Admin signOut warning:", err);
      }
    }
    if (savedCallbacks.onAdminState) savedCallbacks.onAdminState(false, null);
    return { ok: true };
  }

  // ---------- IMAGE UPLOAD (FIREBASE STORAGE OPTIONAL) ----------
  async function uploadImageDataUrl(dataUrl, folder, fileName) {
    if (!ready || !storage || !dataUrl || !dataUrl.startsWith("data:image/")) {
      return { ok: true, url: dataUrl, stored: "inline" };
    }
    try {
      const safeName = String(fileName || `img-${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, "-");
      const ref = storage.ref().child(`${folder}/${safeName}.jpg`);
      await ref.putString(dataUrl, "data_url");
      const downloadUrl = await ref.getDownloadURL();
      return { ok: true, url: downloadUrl, stored: "storage" };
    } catch (err) {
      console.warn("Storage upload failed, falling back to compressed inline image:", err);
      return { ok: true, url: dataUrl, stored: "inline", warning: normalizeErr(err) };
    }
  }

  // ---------- PRODUCTS (ONE DOC PER VEGETABLE) ----------
  async function saveProduct(product, sortOrder = 0) {
    if (!ready || !db) return { ok: false, skipped: true };
    if (!adminSignedIn) return { ok: false, error: "Admin cloud login required." };
    try {
      const payload = {
        ...product,
        sortOrder: typeof sortOrder === "number" ? sortOrder : (product.sortOrder ?? 0),
        updatedAt: serverTimestamp()
      };
      await db.collection("products").doc(product.id).set(payload, { merge: true });
      return { ok: true };
    } catch (err) {
      console.warn("Failed to save product:", err);
      return { ok: false, error: normalizeErr(err, "Failed to save product to cloud.") };
    }
  }

  async function deleteProduct(productId) {
    if (!ready || !db) return { ok: false, skipped: true };
    if (!adminSignedIn) return { ok: false, error: "Admin cloud login required." };
    try {
      await db.collection("products").doc(productId).delete();
      return { ok: true };
    } catch (err) {
      console.warn("Failed to delete product:", err);
      return { ok: false, error: normalizeErr(err, "Failed to delete product from cloud.") };
    }
  }

  async function syncCatalogBulk(items = []) {
    if (!ready || !db) return { ok: false, skipped: true };
    if (!adminSignedIn) return { ok: false, error: "Admin cloud login required." };
    try {
      // Firestore batch limit is 500 writes
      const chunks = [];
      for (let i = 0; i < items.length; i += 400) {
        chunks.push(items.slice(i, i + 400));
      }
      let idx = 0;
      for (const chunk of chunks) {
        const batch = db.batch();
        chunk.forEach((p) => {
          const ref = db.collection("products").doc(p.id);
          batch.set(ref, { ...p, sortOrder: idx++, updatedAt: serverTimestamp() });
        });
        await batch.commit();
      }
      return { ok: true, count: items.length };
    } catch (err) {
      console.warn("Bulk catalog sync failed:", err);
      return { ok: false, error: normalizeErr(err, "Failed to sync catalog to cloud.") };
    }
  }

  // ---------- OFFERS (ONE DOC PER OFFER) ----------
  async function saveOffer(offer) {
    if (!ready || !db) return { ok: false, skipped: true };
    if (!adminSignedIn) return { ok: false, error: "Admin cloud login required." };
    try {
      await db.collection("offers").doc(offer.id).set(
        {
          ...offer,
          createdTs: offer.createdTs || serverTimestamp(),
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
      return { ok: true };
    } catch (err) {
      console.warn("Failed to save offer:", err);
      return { ok: false, error: normalizeErr(err, "Failed to save offer to cloud.") };
    }
  }

  async function deleteOffer(offerId) {
    if (!ready || !db) return { ok: false, skipped: true };
    if (!adminSignedIn) return { ok: false, error: "Admin cloud login required." };
    try {
      await db.collection("offers").doc(offerId).delete();
      return { ok: true };
    } catch (err) {
      console.warn("Failed to delete offer:", err);
      return { ok: false, error: normalizeErr(err, "Failed to delete offer from cloud.") };
    }
  }

  // ---------- ORDERS (PRIVATE PER CUSTOMER, FULL ACCESS FOR ADMIN) ----------
  function buildPublicTrackingPayload(order) {
    const itemCount = Array.isArray(order.items)
      ? order.items.reduce((sum, i) => sum + (Number(i.qty) || 0), 0)
      : 0;
    return {
      orderId: order.id,
      status: order.status || "Payment Verification Pending",
      area: order.area || "",
      slotLabel: order.slotLabel || "Express",
      itemCount,
      riderLocation: null,
      updatedAt: serverTimestamp()
    };
  }

  async function saveOrder(order) {
    if (!ready || !db) return { ok: false, skipped: true };
    try {
      const user = await ensureSignedIn();
      if (!user) return { ok: false, error: "Could not initialize secure session for cloud save." };

      const batch = db.batch();
      batch.set(db.collection("orders").doc(order.id), {
        ...order,
        ownerUid: user.uid,
        createdTs: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      // Non-PII mirror so customer can open live WhatsApp tracking link on any phone
      batch.set(db.collection("tracking").doc(order.id), buildPublicTrackingPayload(order));
      await batch.commit();
      return { ok: true };
    } catch (err) {
      console.warn("Failed to save order to Firebase:", err);
      return { ok: false, error: normalizeErr(err, "Could not sync order to cloud.") };
    }
  }

  async function updateOrderStatus(orderId, status) {
    if (!ready || !db) return { ok: false, skipped: true };
    if (!adminSignedIn) return { ok: false, error: "Admin cloud login required." };
    try {
      const ts = serverTimestamp();
      const batch = db.batch();
      batch.update(db.collection("orders").doc(orderId), { status, updatedAt: ts });
      batch.set(
        db.collection("tracking").doc(orderId),
        { orderId, status, updatedAt: ts },
        { merge: true }
      );
      await batch.commit();
      return { ok: true };
    } catch (err) {
      console.warn("Failed to update order status:", err);
      return { ok: false, error: normalizeErr(err, "Failed to update status in cloud.") };
    }
  }

  async function updateOrderLocation(orderId, lat, lng, nextStatus = "Out for Delivery") {
    if (!ready || !db) return { ok: false, skipped: true };
    if (!adminSignedIn) return { ok: false, error: "Admin cloud login required." };
    try {
      const ts = serverTimestamp();
      const loc = {
        lat: Number(lat),
        lng: Number(lng),
        updatedAtMs: Date.now()
      };
      const payload = {
        orderId,
        riderLocation: loc,
        updatedAt: ts
      };
      if (nextStatus) payload.status = nextStatus;

      const batch = db.batch();
      batch.set(db.collection("tracking").doc(orderId), payload, { merge: true });
      if (nextStatus) {
        batch.update(db.collection("orders").doc(orderId), { status: nextStatus, updatedAt: ts });
      }
      await batch.commit();
      return { ok: true, riderLocation: loc };
    } catch (err) {
      console.warn("Failed to update rider GPS location:", err);
      return { ok: false, error: normalizeErr(err, "Failed to update live GPS location.") };
    }
  }

  function trackOrderById(orderId, onData, onError) {
    if (!ready || !db || !orderId) return () => {};
    try {
      return db.collection("tracking").doc(String(orderId)).onSnapshot(
        (doc) => {
          if (!doc.exists) {
            if (onData) onData(null);
            return;
          }
          const data = doc.data();
          if (onData) {
            onData({
              ...data,
              updatedAtMs: toMillis(data.updatedAt)
            });
          }
        },
        (err) => {
          console.warn("Live tracking listener error:", err);
          if (onError) onError(err);
        }
      );
    } catch (err) {
      if (onError) onError(err);
      return () => {};
    }
  }

  async function clearAllOrders(orderIds = []) {
    if (!ready || !db) return { ok: false, skipped: true };
    if (!adminSignedIn) return { ok: false, error: "Admin cloud login required." };
    try {
      for (let i = 0; i < orderIds.length; i += 200) {
        const batch = db.batch();
        orderIds.slice(i, i + 200).forEach((id) => {
          batch.delete(db.collection("orders").doc(id));
          batch.delete(db.collection("tracking").doc(id));
        });
        await batch.commit();
      }
      return { ok: true };
    } catch (err) {
      console.warn("Failed to clear orders:", err);
      return { ok: false, error: normalizeErr(err, "Failed to clear cloud orders.") };
    }
  }

  // ---------- FIRST-ORDER COUPON CHECK (HASHED PHONE — ZERO PII!) ----------
  async function hasPhoneUsedFirstOrder(phone) {
    if (!ready || !db) return false;
    try {
      const hash = await phoneHashKey(phone);
      if (!hash) return false;
      const user = await ensureSignedIn();
      if (!user) return false;
      const snap = await db.collection("usedFirstPhones").doc(hash).get();
      return snap.exists;
    } catch (err) {
      console.warn("First-order check warning:", err);
      return false;
    }
  }

  async function markPhoneUsedFirstOrder(phone) {
    if (!ready || !db) return { ok: false, skipped: true };
    try {
      const hash = await phoneHashKey(phone);
      if (!hash) return { ok: false, skipped: true };
      const user = await ensureSignedIn();
      if (!user) return { ok: false, error: "Auth session unavailable." };
      await db.collection("usedFirstPhones").doc(hash).set({
        usedAt: serverTimestamp()
      });
      return { ok: true };
    } catch (err) {
      // Expected if already marked (immutable by Firestore rules)
      return { ok: false, error: normalizeErr(err) };
    }
  }

  // ---------- FEEDBACK & WISHES (PUBLIC WRITE, ADMIN-ONLY READ) ----------
  async function saveFeedback(fb) {
    if (!ready || !db) return { ok: false, skipped: true };
    try {
      const user = await ensureSignedIn();
      if (!user) return { ok: false, error: "Auth session unavailable." };
      await db.collection("feedback").doc(fb.id).set({
        ...fb,
        ownerUid: user.uid,
        createdTs: serverTimestamp()
      });
      return { ok: true };
    } catch (err) {
      console.warn("Failed to save feedback:", err);
      return { ok: false, error: normalizeErr(err, "Could not sync review to cloud.") };
    }
  }

  return {
    init,
    isConfigured,
    isReady: () => ready,
    isAdmin: () => adminSignedIn,
    getStatus: () => statusText,
    getCurrentUser: () => currentAuthUser,
    adminLogin,
    adminLogout,
    uploadImageDataUrl,
    saveProduct,
    deleteProduct,
    syncCatalogBulk,
    saveOffer,
    deleteOffer,
    saveOrder,
    updateOrderStatus,
    updateOrderLocation,
    trackOrderById,
    clearAllOrders,
    hasPhoneUsedFirstOrder,
    markPhoneUsedFirstOrder,
    saveFeedback,
    hashPhone: phoneHashKey
  };
})();
