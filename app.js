/**
 * =====================================================================
 *  GROW WITH ORGANIC — MAIN APPLICATION LOGIC
 * =====================================================================
 *  Features:
 *   - Blinkit-style ADD button turning into live - 1 + quantity stepper
 *   - Pack size / variant switching per card
 *   - Live search, category filter, quick chips & sorting
 *   - Slide-over cart drawer with free-delivery bar, coupons & bill details
 *   - Strictly PREPAID ONLY checkout (NO Cash on Delivery)
 *   - One-tap WhatsApp order summary using config.whatsappNumber
 *   - PIN-protected Admin Panel to hide/add/edit vegetables & manage orders
 */

(function () {
  "use strict";

  const CFG = window.BUSINESS_CONFIG;
  const CURRENCY = CFG.currencySymbol || "₹";

  const KEYS = {
    CART: "gwo_cart_v1",
    ORDERS: "gwo_orders_v1",
    CATALOG: "gwo_catalog_v13",
    AREA: "gwo_area_v1",
    COUPON: "gwo_coupon_v1",
    USERS: "gwo_users_v1",
    CURRENT_USER: "gwo_current_user_v1",
    FEEDBACK: "gwo_feedback_v1",
    ADMIN_PIN: "gwo_admin_pin_v1",
    OFFERS: "gwo_offers_v1",
    USED_FIRST_PHONES: "gwo_first_order_used_phones_v1",
    GUEST_ORDER_IDS: "gwo_guest_order_ids_v1"
  };

  function normalizePhone(phone) {
    const d = String(phone || "").replace(/\D/g, "");
    return d.length > 10 ? d.slice(-10) : d;
  }

  function loadOffers() {
    const saved = loadJSON(KEYS.OFFERS, null);
    if (Array.isArray(saved)) return saved;
    return JSON.parse(JSON.stringify(CFG.initialOffers || []));
  }

  // Clear old cached catalogs so updated real Wikimedia photos load immediately
  try {
    ["v1","v2","v3","v4","v5","v6","v7","v8","v9","v10","v11","v12"].forEach((v) =>
      localStorage.removeItem(`gwo_catalog_${v}`)
    );
  } catch {}

  function getAdminPin() {
    return localStorage.getItem(KEYS.ADMIN_PIN) || String(CFG.adminPin);
  }

  // App state
  const state = {
    catalog: loadCatalog(),
    categories: window.INITIAL_CATEGORIES || [],
    cart: loadJSON(KEYS.CART, {}),             // { "id__vIdx": { productId, variantIndex, qty } }
    orders: loadJSON(KEYS.ORDERS, []),         // Local/device order pool (never shown unfiltered to customers!)
    guestOrderIds: loadJSON(KEYS.GUEST_ORDER_IDS, []), // Order IDs placed while logged out on this browser
    adminOrders: [],                           // Populated ONLY when verified Owner Admin is signed into Cloud
    adminCloudEmail: "",
    usedFirstPhones: loadJSON(KEYS.USED_FIRST_PHONES, []),
    offers: loadOffers(),
    heroSlideIndex: 0,
    heroTimer: null,
    feedbacks: loadJSON(KEYS.FEEDBACK, []),
    lastOrder: null,
    selectedRating: 5,
    users: loadJSON(KEYS.USERS, []),
    currentUser: loadJSON(KEYS.CURRENT_USER, null),
    pendingOtp: null,
    pendingOtpPhone: "",
    selectedArea: (() => {
      const saved = localStorage.getItem(KEYS.AREA);
      const valid = Array.isArray(CFG.serviceAreas) && CFG.serviceAreas.includes(saved);
      return valid ? saved : (CFG.serviceAreas[0] || CFG.defaultCity);
    })(),
    activeCategory: "all",
    quickFilter: "all",
    sortBy: "featured",
    searchQuery: "",
    selectedVariants: {},                      // { productId: variantIndex }
    appliedCouponCode: localStorage.getItem(KEYS.COUPON) || "",
    selectedSlotId: (CFG.deliverySlots[0] && CFG.deliverySlots[0].id) || "express",
    selectedPayMethod: "upi",
    selectedBank: "SBI",
    checkoutDraft: null,
    adminUnlocked: false,
    adminSearch: "",
    adminTab: "catalog",
    activeTrackOrderId: "",
    trackUnsub: null,
    trackMap: null,
    trackRiderMarker: null,
    riderWatchId: null,
    riderWatchOrderId: "",
    riderLastPushTs: 0,
    riderLiveLoc: null
  };

  // DOM helpers
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn("Storage save failed:", e);
    }
  }

  function isCloudReady() {
    return !!(window.GWOBackend && window.GWOBackend.isReady());
  }

  function isCloudAdmin() {
    return !!(window.GWOBackend && window.GWOBackend.isReady() && window.GWOBackend.isAdmin());
  }

  function getAdminOrdersList() {
    // Admin page sees ALL customer orders separately from customer profiles
    return isCloudAdmin() ? state.adminOrders : state.orders;
  }

  function getCustomerOwnOrders() {
    // STRICT ISOLATION: Customer profile & My Orders NEVER read state.adminOrders
    // Logged-in customer sees ONLY orders belonging to their own registered mobile number.
    // Guest sees ONLY orders placed as a guest on this device.
    const pool = Array.isArray(state.orders) ? state.orders : [];
    if (state.currentUser && state.currentUser.phone) {
      const userPhone = normalizePhone(state.currentUser.phone);
      if (!userPhone) return [];
      return pool.filter((o) => {
        const orderOwnerPhone = normalizePhone(o.accountPhone || o.customerPhone);
        return orderOwnerPhone === userPhone;
      });
    }
    const guestSet = new Set(Array.isArray(state.guestOrderIds) ? state.guestOrderIds : []);
    return pool.filter((o) => guestSet.has(o.id));
  }

  function generateOrderId() {
    const year = new Date().getFullYear();
    const ts = Date.now().toString(36).toUpperCase().slice(-4);
    let rand = "";
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint8Array(3);
      window.crypto.getRandomValues(buf);
      rand = Array.from(buf, (b) => b.toString(36).padStart(2, "0")).join("").toUpperCase().slice(0, 4);
    } else {
      rand = Math.floor(1000 + Math.random() * 9000).toString(36).toUpperCase().padStart(4, "0").slice(-4);
    }
    return `GWO-${year}-${ts}${rand}`;
  }

  function generateSaltHex() {
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint8Array(12);
      window.crypto.getRandomValues(buf);
      return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
    }
    return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
  }

  async function hashLocalPassword(password, salt) {
    const input = `gwo:pw:v1:${salt}:${String(password || "")}`;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      const data = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    }
    return window.GWOBackend && window.GWOBackend.hashPhone
      ? await window.GWOBackend.hashPhone(input)
      : input;
  }

  async function verifyLocalPassword(user, password) {
    if (!user) return false;
    if (user.passwordHash && user.passwordSalt) {
      const hash = await hashLocalPassword(password, user.passwordSalt);
      return hash === user.passwordHash;
    }
    // Legacy plaintext migration support
    if (user.password && user.password === password) {
      const salt = generateSaltHex();
      user.passwordSalt = salt;
      user.passwordHash = await hashLocalPassword(password, salt);
      delete user.password;
      saveJSON(KEYS.USERS, state.users);
      return true;
    }
    return false;
  }

  async function compressImageFile(file, maxDim = 800, quality = 0.78) {
    if (!file) return "";
    const rawDataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
    if (!rawDataUrl) return "";

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (!w || !h) return resolve(rawDataUrl);
          const scale = Math.min(1, maxDim / Math.max(w, h));
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  }

  async function prepareImageForSave(file, folder, fileName) {
    if (!file) return "";
    const compressed = await compressImageFile(file, 800, 0.78);
    if (!compressed) return "";
    if (isCloudReady() && window.GWOBackend.uploadImageDataUrl) {
      const res = await window.GWOBackend.uploadImageDataUrl(compressed, folder, fileName);
      if (res && res.url) return res.url;
    }
    return compressed;
  }

  function handleCloudError(res, fallbackMsg) {
    if (res && !res.ok && !res.skipped) {
      showToast(res.error || fallbackMsg || "Cloud sync failed — saved locally only.", "error");
      return true;
    }
    return false;
  }

  function loadCatalog() {
    const saved = loadJSON(KEYS.CATALOG, null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return JSON.parse(JSON.stringify(window.INITIAL_VEGETABLES || []));
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMoney(n) {
    return `${CURRENCY}${Math.round(Number(n) || 0)}`;
  }

  function cartKey(productId, variantIndex) {
    return `${productId}__${variantIndex}`;
  }

  function getSelectedVariantIndex(veg) {
    const idx = state.selectedVariants[veg.id] ?? 0;
    return idx >= 0 && idx < veg.variants.length ? idx : 0;
  }

  function getQty(productId, variantIndex) {
    const entry = state.cart[cartKey(productId, variantIndex)];
    return entry ? entry.qty : 0;
  }

  function getDiscountPct(price, mrp) {
    if (!mrp || mrp <= price) return 0;
    return Math.round(((mrp - price) / mrp) * 100);
  }

  function isVisibleToCustomer(veg) {
    if (veg.enabled === false) return false;
    if (Array.isArray(CFG.excludedVegetableIds) && CFG.excludedVegetableIds.includes(veg.id)) {
      return false;
    }
    return true;
  }

  function getProductById(id) {
    return state.catalog.find((p) => p.id === id);
  }

  // ---------- TOASTS ----------
  function showToast(msg, type = "ok") {
    const container = $("#toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type === "error" ? "error" : ""}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.2s";
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  // ---------- BRAND HYDRATION FROM config.js ----------
  function applyBrandConfig() {
    document.title = `${CFG.storeName} — Organic Vegetables in ${CFG.defaultCity}`;
    $("#header-store-name").textContent = CFG.storeName;
    $("#footer-store-name").textContent = CFG.storeName;
    $("#success-store-name").textContent = CFG.storeName;
    $("#header-eta").textContent = CFG.deliveryEta;
    $("#header-area-text").textContent = state.selectedArea;
    $("#strip-harvest-note").textContent = CFG.harvestNote;
    $("#strip-free-delivery").textContent = `Free delivery on orders ${formatMoney(CFG.freeDeliveryAbove)}+`;
    $("#drawer-subtitle").textContent = `${CFG.deliveryEta} · Prepaid Only`;
    $("#footer-contact").textContent = `WhatsApp / Support: ${CFG.displayPhone}  •  ${CFG.supportEmail}`;
    $("#pay-upi-id").textContent = CFG.upiId;
    $("#pay-upi-payee").textContent = CFG.upiPayeeName;
    if ($("#pay-gpay-number")) $("#pay-gpay-number").textContent = CFG.displayPhone;
    if ($("#footer-map-link") && CFG.shopMapUrl) $("#footer-map-link").href = CFG.shopMapUrl;

    // Live Business Mode vs Demo Testing Mode
    const isLive = CFG.liveMode === true;
    const isPlaceholderUpi = /growwithorganic@upi|yourbusiness@upi/i.test(String(CFG.upiId || ""));
    const demoPayBtn = $("#demo-pay-btn");
    if (demoPayBtn) demoPayBtn.classList.toggle("hidden", isLive);
    if ($("#placeholder-upi-warning")) {
      $("#placeholder-upi-warning").classList.toggle("hidden", !isPlaceholderUpi);
    }
    if (isLive) {
      // Hide unfinished demo Card/NetBanking methods in real business mode
      $$('.pay-method[data-method="card"], .pay-method[data-method="netbanking"]').forEach((el) => {
        el.classList.add("hidden");
      });
      // Hide demo OTP button in live mode
      const demoOtpBtn = $("#demo-otp-btn");
      const authDiv = $(".auth-divider");
      if (demoOtpBtn) demoOtpBtn.classList.add("hidden");
      if (authDiv) authDiv.classList.add("hidden");
      const fpNote = $("#forgot-password-note");
      if (fpNote) {
        fpNote.innerHTML = `Forgot password? Message us on WhatsApp (<strong>${escapeHtml(CFG.displayPhone)}</strong>), or order as a guest — login is optional!`;
      }
      const confirmBtn = $("#confirm-paid-btn");
      if (confirmBtn) confirmBtn.textContent = "Submit Payment & Book Order →";
    }

    // Build and start auto-sliding hero carousel + live offers strip
    renderLiveOffers();
    buildHeroCarousel();
  }

  // ---------- AUTO-SLIDING HERO CAROUSEL ----------
  function getActiveHeroSlides() {
    const offerSlides = (state.offers || [])
      .filter((o) => o.enabled !== false && o.image)
      .map((o) => ({
        image: o.image,
        badge: `🎁 ${o.badge || "LIVE OFFER"}`,
        title: escapeHtml(o.title || "Special Offer"),
        subtitle: escapeHtml(o.description || "") + (o.couponCode ? ` — Use code <strong>${escapeHtml(o.couponCode)}</strong>` : "")
      }));
    const defaultSlides = Array.isArray(CFG.heroSlides) && CFG.heroSlides.length > 0
      ? CFG.heroSlides
      : [{
          image: "https://commons.wikimedia.org/wiki/Special:FilePath/Vegetables.jpg?width=1200",
          badge: "🌿 Farm-Fresh Organic",
          title: "Fresh organic veggies,<br />picked today &amp; delivered fast.",
          subtitle: `Direct from chemical-free farms across <strong>${escapeHtml(CFG.defaultCity)}</strong>.`
        }];
    return [...offerSlides, ...defaultSlides];
  }

  function showHeroSlide(index) {
    const slides = getActiveHeroSlides();
    if (!slides.length) return;
    state.heroSlideIndex = (index + slides.length) % slides.length;
    const active = slides[state.heroSlideIndex];

    $$("#hero-slides-layer .hero-slide-bg").forEach((el, i) => {
      el.classList.toggle("active", i === state.heroSlideIndex);
    });
    $$("#hero-dots .hero-dot").forEach((dot, i) => {
      dot.classList.toggle("active", i === state.heroSlideIndex);
    });

    if ($("#hero-slide-badge")) $("#hero-slide-badge").textContent = active.badge || "🌿 Farm-Fresh Organic";
    if ($("#hero-slide-title")) $("#hero-slide-title").innerHTML = active.title || "";
    if ($("#hero-slide-subtitle")) $("#hero-slide-subtitle").innerHTML = active.subtitle || "";
  }

  function startHeroAutoSlide() {
    stopHeroAutoSlide();
    const slides = getActiveHeroSlides();
    if (slides.length <= 1) return;
    state.heroTimer = setInterval(() => {
      showHeroSlide(state.heroSlideIndex + 1);
    }, 4000);
  }

  function stopHeroAutoSlide() {
    if (state.heroTimer) {
      clearInterval(state.heroTimer);
      state.heroTimer = null;
    }
  }

  function buildHeroCarousel() {
    const layer = $("#hero-slides-layer");
    const dots = $("#hero-dots");
    if (!layer || !dots) return;
    const slides = getActiveHeroSlides();

    layer.innerHTML = slides
      .map(
        (s, i) =>
          `<div class="hero-slide-bg ${i === 0 ? "active" : ""}" style="background-image:url('${escapeHtml(s.image)}')"></div>`
      )
      .join("");

    dots.innerHTML = slides
      .map(
        (_, i) =>
          `<button type="button" class="hero-dot ${i === 0 ? "active" : ""}" data-hero-dot="${i}" aria-label="Show slide ${i + 1}"></button>`
      )
      .join("");

    state.heroSlideIndex = 0;
    showHeroSlide(0);
    startHeroAutoSlide();
  }

  function hasUsedFirstOrder(phone) {
    const clean = normalizePhone(phone);
    if (!clean || clean.length < 10) return false;
    if (Array.isArray(state.usedFirstPhones) && state.usedFirstPhones.includes(clean)) {
      return true;
    }
    return (state.orders || []).some((o) => normalizePhone(o.customerPhone) === clean);
  }

  function markFirstOrderUsed(phone) {
    const clean = normalizePhone(phone);
    if (!clean || clean.length < 10) return;
    if (!state.usedFirstPhones.includes(clean)) {
      state.usedFirstPhones.push(clean);
      saveJSON(KEYS.USED_FIRST_PHONES, state.usedFirstPhones, true);
    }
    if (window.GWOBackend && window.GWOBackend.isReady()) {
      window.GWOBackend.markPhoneUsedFirstOrder(clean);
    }
  }

  function getActiveCustomerPhone() {
    if (state.checkoutDraft && state.checkoutDraft.phone) return normalizePhone(state.checkoutDraft.phone);
    if (state.currentUser && state.currentUser.phone) return normalizePhone(state.currentUser.phone);
    return "";
  }

  function isCouponFirstOrderOnly(coupon) {
    if (!coupon) return false;
    return coupon.firstOrderOnly === true || String(coupon.code || "").toUpperCase() === "FIRST50";
  }

  function isCouponEligible(coupon, phone = getActiveCustomerPhone()) {
    if (!coupon) return false;
    if (isCouponFirstOrderOnly(coupon) && hasUsedFirstOrder(phone)) return false;
    return true;
  }

  function renderPromoCouponCard() {
    const tag = $("#promo-coupon-tag");
    const title = $("#promo-coupon-title");
    const sub = $("#promo-coupon-sub");
    const btn = $("#promo-coupon-btn");
    if (!btn || !title || !sub) return;
    const used = hasUsedFirstOrder(getActiveCustomerPhone());
    if (used) {
      if (tag) tag.textContent = "RETURNING CUSTOMER";
      title.textContent = "Use Code: ORGANIC10";
      sub.textContent = "10% off up to ₹60 on ₹199+ orders";
      btn.dataset.activePromoCode = "ORGANIC10";
    } else {
      if (tag) tag.textContent = "FIRST ORDER PERK";
      title.textContent = "Use Code: FIRST50";
      sub.textContent = "Flat ₹50 off on ₹249+ (1st order only)";
      btn.dataset.activePromoCode = "FIRST50";
    }
  }

  function updateAuthFirstOfferBanner(typedPhone = "") {
    const banner = $("#auth-first-offer-banner");
    if (!banner) return;
    const phone = normalizePhone(typedPhone || (state.currentUser && state.currentUser.phone) || "");
    const used = phone.length === 10 && hasUsedFirstOrder(phone);
    banner.classList.toggle("hidden", used);
  }

  // ---------- LIVE OWNER-PUBLISHED OFFERS STRIP ----------
  function renderLiveOffers() {
    const wrap = $("#live-offers-wrap");
    const grid = $("#live-offers-grid");
    if (!wrap || !grid) return;

    const activePhone = getActiveCustomerPhone();
    const firstOrderUsed = hasUsedFirstOrder(activePhone);

    const live = (state.offers || []).filter((o) => {
      if (o.enabled === false) return false;
      if (firstOrderUsed && String(o.couponCode || "").toUpperCase() === "FIRST50") return false;
      return true;
    });
    if (live.length === 0) {
      wrap.classList.add("hidden");
      grid.innerHTML = "";
      return;
    }

    wrap.classList.remove("hidden");
    grid.innerHTML = live
      .map((o) => {
        const theme = ["green", "amber", "blue", "coral"].includes(o.theme) ? o.theme : "green";
        return `
          <div class="offer-banner-card offer-theme-${theme}" ${o.couponCode ? `data-apply-code="${escapeHtml(o.couponCode)}" style="cursor:pointer;"` : ""}>
            <div>
              <span class="offer-banner-badge">${escapeHtml(o.badge || "OFFER")}</span>
              <h4>${escapeHtml(o.title)}</h4>
              <p>${escapeHtml(o.description)}</p>
            </div>
            ${
              o.image
                ? `<img src="${escapeHtml(o.image)}" alt="${escapeHtml(o.title)}" class="offer-mini-thumb" referrerpolicy="no-referrer" />`
                : o.couponCode
                ? `<div class="offer-code-chip">CODE<br />${escapeHtml(o.couponCode)}</div>`
                : `<span style="font-size:28px;">🎁</span>`
            }
          </div>
        `;
      })
      .join("");
  }

  // ---------- CART CALCULATIONS ----------
  function calculateCart() {
    let totalItems = 0;
    let itemTotal = 0;
    let mrpTotal = 0;
    const lines = [];

    for (const key of Object.keys(state.cart)) {
      const entry = state.cart[key];
      const veg = getProductById(entry.productId);
      if (!veg || !isVisibleToCustomer(veg) || !veg.inStock) continue;
      const vIdx = entry.variantIndex < veg.variants.length ? entry.variantIndex : 0;
      const variant = veg.variants[vIdx];
      const qty = entry.qty;
      if (qty <= 0) continue;

      const lineTotal = variant.price * qty;
      const lineMrp = (variant.mrp || variant.price) * qty;
      totalItems += qty;
      itemTotal += lineTotal;
      mrpTotal += lineMrp;

      lines.push({
        key,
        productId: veg.id,
        variantIndex: vIdx,
        name: veg.name,
        localName: veg.localName || "",
        emoji: veg.emoji || "🥬",
        image: veg.image || "",
        accent: veg.accent || "#E8F5E9",
        unit: variant.label,
        price: variant.price,
        mrp: variant.mrp || variant.price,
        qty,
        lineTotal
      });
    }

    const mrpSavings = Math.max(0, mrpTotal - itemTotal);

    // Coupon check
    let couponDiscount = 0;
    let activeCoupon = null;
    if (state.appliedCouponCode) {
      const c = (CFG.coupons || []).find(
        (x) => x.code.toUpperCase() === state.appliedCouponCode.toUpperCase()
      );
      if (c && itemTotal >= c.minOrder && isCouponEligible(c)) {
        activeCoupon = c;
        if (c.type === "percent") {
          couponDiscount = Math.min(c.maxDiscount || 9999, Math.round((itemTotal * c.value) / 100));
        } else {
          couponDiscount = Math.min(c.value, itemTotal);
        }
      }
    }

    const afterCoupon = Math.max(0, itemTotal - couponDiscount);
    const qualifiesFree = itemTotal >= CFG.freeDeliveryAbove;
    const deliveryFee = totalItems === 0 ? 0 : qualifiesFree ? 0 : CFG.deliveryFee;
    const handlingFee = totalItems === 0 ? 0 : CFG.handlingFee;
    const grandTotal = totalItems === 0 ? 0 : afterCoupon + deliveryFee + handlingFee;
    const totalSavings = mrpSavings + couponDiscount + (qualifiesFree && totalItems > 0 ? CFG.deliveryFee : 0);

    return {
      lines,
      totalItems,
      itemTotal,
      mrpTotal,
      mrpSavings,
      activeCoupon,
      couponDiscount,
      qualifiesFree,
      deliveryFee,
      handlingFee,
      grandTotal,
      totalSavings
    };
  }

  // ---------- FLY-TO-CART ANIMATION ----------
  function animateAddToCart(productId, sourceEl) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const veg = getProductById(productId);
    const cartTarget = $("#cart-header-btn");
    if (!sourceEl || !cartTarget) return;

    const startRect = sourceEl.getBoundingClientRect();
    const endRect = cartTarget.getBoundingClientRect();

    const bubble = document.createElement("div");
    bubble.className = "fly-to-cart";
    bubble.textContent = (veg && veg.emoji) || "🥬";
    bubble.style.left = `${startRect.left + startRect.width / 2 - 19}px`;
    bubble.style.top = `${startRect.top + startRect.height / 2 - 19}px`;
    document.body.appendChild(bubble);

    const dx = (endRect.left + endRect.width / 2) - (startRect.left + startRect.width / 2);
    const dy = (endRect.top + endRect.height / 2) - (startRect.top + startRect.height / 2);

    requestAnimationFrame(() => {
      bubble.style.transform = `translate(${dx}px, ${dy}px) scale(0.35)`;
      bubble.style.opacity = "0.2";
    });

    setTimeout(() => {
      bubble.remove();
      cartTarget.classList.remove("cart-bounce");
      void cartTarget.offsetWidth;
      cartTarget.classList.add("cart-bounce");
      const sticky = $("#sticky-cart-bar");
      if (sticky && !sticky.classList.contains("hidden")) {
        sticky.classList.remove("cart-bounce");
        void sticky.offsetWidth;
        sticky.classList.add("cart-bounce");
      }
    }, 560);
  }

  // ---------- CART MUTATIONS (+1 / -1) ----------
  function addToCart(productId, variantIndex) {
    const veg = getProductById(productId);
    if (!veg || !veg.inStock) {
      showToast("This item is currently out of stock", "error");
      return;
    }
    const key = cartKey(productId, variantIndex);
    if (state.cart[key]) {
      state.cart[key].qty += 1;
    } else {
      state.cart[key] = { productId, variantIndex, qty: 1 };
    }
    saveJSON(KEYS.CART, state.cart);
    syncUI();
  }

  function updateQty(productId, variantIndex, delta) {
    const key = cartKey(productId, variantIndex);
    const current = state.cart[key];
    if (!current && delta > 0) {
      addToCart(productId, variantIndex);
      return;
    }
    if (!current) return;

    const next = current.qty + delta;
    if (next <= 0) {
      delete state.cart[key];
    } else {
      current.qty = Math.min(50, next);
    }
    saveJSON(KEYS.CART, state.cart);
    syncUI();
  }

  function clearCart() {
    state.cart = {};
    state.appliedCouponCode = "";
    localStorage.removeItem(KEYS.COUPON);
    saveJSON(KEYS.CART, state.cart);
    syncUI();
    showToast("Cart cleared");
  }

  // ---------- RENDER: CATEGORIES ----------
  function renderCategories() {
    const strip = $("#category-strip");
    strip.innerHTML = state.categories
      .map((c) => {
        const active = state.activeCategory === c.id ? "active" : "";
        return `
          <button type="button" class="cat-card ${active}" data-cat="${escapeHtml(c.id)}" role="tab" aria-selected="${active ? "true" : "false"}">
            <span class="cat-icon" style="background:${escapeHtml(c.color)}">${escapeHtml(c.icon)}</span>
            <span class="cat-label">${escapeHtml(c.name)}</span>
          </button>
        `;
      })
      .join("");
  }

  // ---------- RENDER: PRODUCT VISUAL HELPER ----------
  function renderVisualHTML(veg, extraClass = "") {
    if (veg.image) {
      return `
        <img
          src="${escapeHtml(veg.image)}"
          alt="${escapeHtml(veg.name)}"
          loading="lazy"
          referrerpolicy="no-referrer"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-block';"
        />
        <span class="product-emoji-stage ${extraClass}" style="display:none">${escapeHtml(veg.emoji || "🥬")}</span>
      `;
    }
    return `<span class="product-emoji-stage ${extraClass}">${escapeHtml(veg.emoji || "🥬")}</span>`;
  }

  // ---------- RENDER: SINGLE BLINKIT PRODUCT CARD ----------
  function renderProductCard(veg) {
    const vIdx = getSelectedVariantIndex(veg);
    const variant = veg.variants[vIdx];
    const qty = getQty(veg.id, vIdx);
    const discount = getDiscountPct(variant.price, variant.mrp);
    const outClass = veg.inStock ? "" : "out-of-stock";

    const variantsHtml = veg.variants
      .map((v, i) => `
        <button
          type="button"
          class="variant-pill ${i === vIdx ? "active" : ""}"
          data-variant-product="${escapeHtml(veg.id)}"
          data-variant-index="${i}"
        >${escapeHtml(v.label)}</button>
      `)
      .join("");

    const actionHtml = !veg.inStock
      ? `<button type="button" class="add-btn not-avail-btn" disabled>Not Available</button>`
      : qty > 0
      ? `
        <div class="qty-stepper" aria-label="Quantity selector">
          <button type="button" data-dec-product="${escapeHtml(veg.id)}" data-dec-variant="${vIdx}" aria-label="Decrease quantity">−</button>
          <span class="qty-val">${qty}</span>
          <button type="button" data-inc-product="${escapeHtml(veg.id)}" data-inc-variant="${vIdx}" aria-label="Increase quantity">+</button>
        </div>
      `
      : `
        <button type="button" class="add-btn" data-add-product="${escapeHtml(veg.id)}" data-add-variant="${vIdx}">ADD</button>
      `;

    const availHtml = veg.inStock
      ? `<div class="avail-status in"><span class="avail-dot"></span> Available</div>`
      : `<div class="avail-status out"><span class="avail-dot"></span> Not Available</div>`;

    return `
      <article class="product-card ${outClass}">
        ${discount > 0 ? `<span class="discount-ribbon">${discount}% OFF</span>` : ""}
        ${!veg.inStock ? `<span class="stock-ribbon">Not Available</span>` : ""}
        <div class="product-media" style="background:${escapeHtml(veg.accent || "#F1FAF2")}" data-open-product="${escapeHtml(veg.id)}">
          ${renderVisualHTML(veg)}
          <span class="eta-tag">⏱ 35 MINS</span>
          ${veg.badge ? `<span class="card-badge-tag">${escapeHtml(veg.badge)}</span>` : ""}
        </div>
        <h3 class="product-title" data-open-product="${escapeHtml(veg.id)}">${escapeHtml(veg.name)}</h3>
        <div class="product-local">${escapeHtml(veg.localName || veg.farmOrigin || "Organic Farm Direct")}</div>
        <div class="variant-row">${variantsHtml}</div>
        ${availHtml}
        <div class="card-bottom">
          <div class="price-block">
            <span class="price-now">${formatMoney(variant.price)}</span>
            ${variant.mrp > variant.price ? `<span class="price-mrp">${formatMoney(variant.mrp)}</span>` : ""}
          </div>
          ${actionHtml}
        </div>
      </article>
    `;
  }

  // ---------- FILTER & SORT PRODUCTS ----------
  function getFilteredProducts() {
    const q = state.searchQuery.trim().toLowerCase();
    let list = state.catalog.filter(isVisibleToCustomer);

    if (state.activeCategory !== "all") {
      list = list.filter((p) => p.category === state.activeCategory);
    }

    if (q) {
      list = list.filter((p) => {
        const hay = `${p.name} ${p.localName || ""} ${p.category} ${p.description || ""} ${p.farmOrigin || ""}`.toLowerCase();
        return hay.includes(q);
      });
    }

    if (state.quickFilter === "bestseller") {
      list = list.filter((p) => /best|hit|value|picked/i.test(p.badge || ""));
    } else if (state.quickFilter === "under50") {
      list = list.filter((p) => p.variants[0] && p.variants[0].price <= 50);
    } else if (state.quickFilter === "discount") {
      list = list.filter((p) => {
        const v = p.variants[0];
        return v && getDiscountPct(v.price, v.mrp) >= 22;
      });
    }

    const sorted = [...list];
    if (state.sortBy === "price_asc") {
      sorted.sort((a, b) => a.variants[0].price - b.variants[0].price);
    } else if (state.sortBy === "price_desc") {
      sorted.sort((a, b) => b.variants[0].price - a.variants[0].price);
    } else if (state.sortBy === "discount_desc") {
      sorted.sort(
        (a, b) =>
          getDiscountPct(b.variants[0].price, b.variants[0].mrp) -
          getDiscountPct(a.variants[0].price, a.variants[0].mrp)
      );
    } else if (state.sortBy === "name_asc") {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }

    return sorted;
  }

  // ---------- RENDER: FEATURED COMBOS & MAIN GRID ----------
  function renderCatalog() {
    const showFeatured = state.activeCategory === "all" && !state.searchQuery.trim() && state.quickFilter === "all";
    const featuredSection = $("#featured-section");
    const combos = state.catalog.filter((p) => isVisibleToCustomer(p) && p.category === "combos").slice(0, 3);

    if (showFeatured && combos.length > 0) {
      featuredSection.classList.remove("hidden");
      $("#featured-grid").innerHTML = combos.map(renderProductCard).join("");
    } else {
      featuredSection.classList.add("hidden");
    }

    const filtered = getFilteredProducts();
    const catObj = state.categories.find((c) => c.id === state.activeCategory);
    $("#section-title").textContent = state.searchQuery.trim()
      ? `Results for "${state.searchQuery.trim()}"`
      : catObj && catObj.id !== "all"
      ? `${catObj.icon} ${catObj.name}`
      : "All Organic Vegetables";
    $("#item-count-pill").textContent = `${filtered.length} ${filtered.length === 1 ? "item" : "items"}`;

    const grid = $("#product-grid");
    const empty = $("#empty-state");
    if (filtered.length === 0) {
      grid.innerHTML = "";
      empty.classList.remove("hidden");
    } else {
      empty.classList.add("hidden");
      grid.innerHTML = filtered.map(renderProductCard).join("");
    }
  }

  // ---------- RENDER: CART HEADER, STICKY BAR & DRAWER ----------
  function renderCartUI() {
    const summary = calculateCart();

    // Header cart badge (clean [bag 0 ₹0] pill)
    const pillCount = $("#cart-pill-count");
    const pillTotal = $("#cart-pill-total");
    if (pillCount) pillCount.textContent = String(summary.totalItems);
    if (pillTotal) pillTotal.textContent = formatMoney(summary.grandTotal);
    const headerText = $("#cart-header-text");
    if (headerText) {
      if (summary.totalItems > 0) {
        headerText.innerHTML = `
          <span class="cart-header-count">${summary.totalItems} ${summary.totalItems === 1 ? "item" : "items"}</span>
          <span class="cart-header-total">${formatMoney(summary.grandTotal)}</span>
        `;
      } else {
        headerText.innerHTML = `<span class="cart-header-empty">My Cart</span>`;
      }
    }

    // Orders badge (strictly THIS customer's own orders — NEVER admin/other customers' orders)
    const ordersBadge = $("#orders-count-badge");
    const myOrdersCount = getCustomerOwnOrders().length;
    if (myOrdersCount > 0) {
      ordersBadge.textContent = String(myOrdersCount);
      ordersBadge.classList.remove("hidden");
    } else {
      ordersBadge.classList.add("hidden");
    }

    // Sticky bottom bar
    const sticky = $("#sticky-cart-bar");
    document.body.classList.toggle("has-cart-items", summary.totalItems > 0);
    if (summary.totalItems > 0) {
      sticky.classList.remove("hidden");
      $("#sticky-cart-count").textContent = `${summary.totalItems} ${summary.totalItems === 1 ? "item" : "items"} added`;
      $("#sticky-cart-total").textContent = formatMoney(summary.grandTotal);
      $("#sticky-cart-save").textContent = summary.totalSavings > 0 ? `Save ${formatMoney(summary.totalSavings)}` : "";
    } else {
      sticky.classList.add("hidden");
    }

    // Free delivery bar
    const fdBox = $("#free-delivery-box");
    const fdText = $("#fd-text");
    const fdFill = $("#fd-fill");
    if (summary.totalItems === 0) {
      fdBox.classList.add("hidden");
    } else {
      fdBox.classList.remove("hidden");
      const pct = Math.min(100, Math.round((summary.itemTotal / CFG.freeDeliveryAbove) * 100));
      fdFill.style.width = `${pct}%`;
      if (summary.qualifiesFree) {
        fdText.innerHTML = `🎉 Awesome! You unlocked <strong>FREE delivery</strong> on this order.`;
      } else {
        const more = CFG.freeDeliveryAbove - summary.itemTotal;
        fdText.innerHTML = `Add <strong>${formatMoney(more)}</strong> more to unlock FREE delivery!`;
      }
    }

    // Drawer empty vs filled
    const hasItems = summary.lines.length > 0;
    $("#empty-cart").classList.toggle("hidden", hasItems);
    $("#cart-items-wrap").classList.toggle("hidden", !hasItems);
    $("#coupon-box").classList.toggle("hidden", !hasItems);
    $("#bill-box").classList.toggle("hidden", !hasItems);
    $("#drawer-footer").classList.toggle("hidden", !hasItems);

    if (!hasItems) return;

    $("#cart-items-label").textContent = `${summary.totalItems} ${summary.totalItems === 1 ? "Item" : "Items"} in Cart`;
    $("#cart-items-list").innerHTML = summary.lines
      .map(
        (line) => `
          <div class="cart-item-row">
            <div class="ci-thumb" style="background:${escapeHtml(line.accent)}">
              ${
                line.image
                  ? `<img src="${escapeHtml(line.image)}" alt="${escapeHtml(line.name)}" onerror="this.style.display='none'; this.parentElement.textContent='${escapeHtml(line.emoji)}';" />`
                  : escapeHtml(line.emoji)
              }
            </div>
            <div>
              <div class="ci-name">${escapeHtml(line.name)}</div>
              <div class="ci-unit">${escapeHtml(line.unit)}</div>
              <div class="ci-price">
                ${formatMoney(line.lineTotal)}
                ${line.mrp > line.price ? `<s>${formatMoney(line.mrp * line.qty)}</s>` : ""}
              </div>
            </div>
            <div class="qty-stepper sm">
              <button type="button" data-dec-product="${escapeHtml(line.productId)}" data-dec-variant="${line.variantIndex}">−</button>
              <span class="qty-val">${line.qty}</span>
              <button type="button" data-inc-product="${escapeHtml(line.productId)}" data-inc-variant="${line.variantIndex}">+</button>
            </div>
          </div>
        `
      )
      .join("");

    // Coupons
    const appliedWrap = $("#applied-coupon");
    if (summary.activeCoupon) {
      appliedWrap.classList.remove("hidden");
      $("#applied-coupon-text").textContent = `✓ ${summary.activeCoupon.code} applied (saved ${formatMoney(summary.couponDiscount)})`;
    } else {
      appliedWrap.classList.add("hidden");
    }

    $("#coupon-suggestions").innerHTML = (CFG.coupons || [])
      .filter((c) => isCouponEligible(c))
      .map(
        (c) => `
          <button type="button" class="coupon-chip" data-apply-code="${escapeHtml(c.code)}" title="${escapeHtml(c.description)}">
            ${escapeHtml(c.code)} · Min ${formatMoney(c.minOrder)}
          </button>
        `
      )
      .join("");

    // Bill
    $("#bill-item-total").textContent = formatMoney(summary.itemTotal);
    const mrpRow = $("#bill-mrp-row");
    if (summary.mrpSavings > 0) {
      mrpRow.classList.remove("hidden");
      $("#bill-mrp-save").textContent = `−${formatMoney(summary.mrpSavings)}`;
    } else {
      mrpRow.classList.add("hidden");
    }

    const cRow = $("#bill-coupon-row");
    if (summary.couponDiscount > 0) {
      cRow.classList.remove("hidden");
      $("#bill-coupon-save").textContent = `−${formatMoney(summary.couponDiscount)}`;
    } else {
      cRow.classList.add("hidden");
    }

    $("#bill-delivery").innerHTML = summary.deliveryFee === 0 ? `<strong style="color:#0C831F">FREE</strong>` : formatMoney(summary.deliveryFee);
    $("#bill-handling").textContent = formatMoney(summary.handlingFee);
    $("#bill-grand-total").textContent = formatMoney(summary.grandTotal);

    const savingsBanner = $("#bill-savings-banner");
    if (summary.totalSavings > 0) {
      savingsBanner.classList.remove("hidden");
      savingsBanner.textContent = `🎉 You save ${formatMoney(summary.totalSavings)} on this order!`;
    } else {
      savingsBanner.classList.add("hidden");
    }

    // Min order check
    const minWarn = $("#min-order-warn");
    const checkoutBtn = $("#proceed-checkout-btn");
    $("#checkout-cta-price").textContent = formatMoney(summary.grandTotal);
    if (summary.itemTotal < CFG.minOrderAmount) {
      minWarn.classList.remove("hidden");
      minWarn.textContent = `Minimum order is ${formatMoney(CFG.minOrderAmount)}. Add ${formatMoney(CFG.minOrderAmount - summary.itemTotal)} more.`;
      checkoutBtn.disabled = true;
      checkoutBtn.style.opacity = "0.6";
    } else {
      minWarn.classList.add("hidden");
      checkoutBtn.disabled = false;
      checkoutBtn.style.opacity = "1";
    }
  }

  function syncUI() {
    renderCategories();
    renderCatalog();
    renderCartUI();
    renderAuthButton();
    renderLiveOffers();
    renderPromoCouponCard();
  }

  // ---------- LOGIN / SIGN UP / ACCOUNT / LOG OUT ----------
  function renderAuthButton() {
    const btn = $("#auth-btn");
    const label = $("#auth-btn-label");
    if (!btn || !label) return;
    if (state.currentUser) {
      const firstName = String(state.currentUser.name || "Account").split(" ")[0];
      label.textContent = firstName;
      btn.classList.add("logged-in");
      btn.setAttribute("aria-label", `Account: ${state.currentUser.name}`);
    } else {
      label.textContent = "Login";
      btn.classList.remove("logged-in");
      btn.setAttribute("aria-label", "Login or Sign Up");
    }
  }

  function setAuthTab(tab) {
    $$(".auth-tab").forEach((t) => t.classList.toggle("active", t.dataset.authTab === tab));
    $("#login-form").classList.toggle("hidden", tab !== "login");
    $("#signup-form").classList.toggle("hidden", tab !== "signup");
    if ($("#forgot-form")) $("#forgot-form").classList.add("hidden");
    $("#login-error").classList.add("hidden");
    $("#signup-error").classList.add("hidden");
    if ($("#forgot-error")) $("#forgot-error").classList.add("hidden");
  }

  function isDirectOtpConfigured() {
    const otp = CFG.whatsappOtp;
    return !!(otp && otp.enabled === true && otp.endpoint && /^https?:\/\//i.test(String(otp.endpoint)));
  }

  function generateSecureOtp6() {
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return String(100000 + (buf[0] % 900000));
    }
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function clearPendingResetState() {
    state.pendingResetCode = null;
    state.pendingResetPhone = "";
    state.pendingResetToken = "";
    state.pendingResetMode = "";
    state.pendingResetExpiresAt = 0;
    state.pendingResetAttempts = 0;
  }

  function updateForgotTargetPreview(rawPhone) {
    const preview = $("#forgot-target-preview");
    if (!preview) return;
    const ph = normalizePhone(rawPhone);
    if (ph.length === 10) {
      preview.innerHTML = isDirectOtpConfigured()
        ? `A 6-digit code will be sent <strong>directly to +91 ${escapeHtml(ph)} on WhatsApp</strong> (expires in 5 min).`
        : `WhatsApp will open strictly to <strong>your number (+91 ${escapeHtml(ph)})</strong> — NOT the store owner.`;
    } else {
      preview.innerHTML = `The 6-digit code will go to <strong>your own WhatsApp number</strong> — not the store owner.`;
    }
  }

  function openForgotForm() {
    $("#login-form").classList.add("hidden");
    $("#signup-form").classList.add("hidden");
    $("#forgot-form").classList.remove("hidden");
    $("#forgot-error").classList.add("hidden");
    $("#forgot-phone").value = $("#login-phone").value.trim();

    $("#forgot-demo-section").classList.remove("hidden");
    $("#forgot-code-fields").classList.add("hidden");
    $("#forgot-code-input").value = "";
    clearPendingResetState();
    updateForgotTargetPreview($("#forgot-phone").value);
  }

  function switchProfileView(viewName) {
    const titles = {
      home: ["My Profile", "Orders, returns, help center & account settings"],
      orders: ["My Orders", "Your personal prepaid bookings only"],
      edit: ["Edit Profile", "Update your display name and email"],
      address: ["Saved Address", "Auto-fills during 522329 prepaid checkout"],
      password: ["Change Password", "Keep your login password updated"],
      returns: ["Returns & Refunds", "2-hour freshness replacement & refund support"],
      coupons: ["My Coupons", "Available discounts for your account"],
      help: ["Help Center", "FAQs & direct WhatsApp support"],
      about: [`About ${CFG.storeName}`, "Fresh farm-direct organic produce in 522329"]
    };
    const [t, s] = titles[viewName] || titles.home;
    $("#account-modal-title").textContent = t;
    $("#account-modal-sub").textContent = s;

    $("#profile-home-view").classList.toggle("hidden", viewName !== "home");
    $$("#account-modal .profile-subview").forEach((el) => el.classList.add("hidden"));
    if (viewName !== "home") {
      const target = $(`#profile-view-${viewName}`);
      if (target) target.classList.remove("hidden");
    }

    if (viewName === "orders") {
      const box = $("#profile-orders-list");
      if (box) box.innerHTML = renderCustomerOrdersHTML(getCustomerOwnOrders());
    }
    if (viewName === "edit" && state.currentUser) {
      $("#ep-name").value = state.currentUser.name || "";
      $("#ep-email").value = state.currentUser.email || "";
    }
    const myOrdersForReturn = getCustomerOwnOrders();
    if (viewName === "returns" && myOrdersForReturn.length > 0 && !$("#ret-order-id").value) {
      $("#ret-order-id").value = myOrdersForReturn[0].id;
    }
    if (viewName === "coupons") {
      const eligible = (CFG.coupons || []).filter((c) => isCouponEligible(c));
      const box = $("#profile-coupons-list");
      box.innerHTML = eligible.length === 0
        ? `<div class="empty-cart"><div class="empty-emoji">🎟️</div><p>No active coupons available right now.</p></div>`
        : eligible
            .map(
              (c) => `
                <div class="profile-coupon-card">
                  <div>
                    <strong style="color:#086316;">${escapeHtml(c.code)}</strong>
                    <div style="font-size:12px;color:#3A4D3E;margin-top:2px;">${escapeHtml(c.description)}</div>
                  </div>
                  <button type="button" class="btn btn-outline-sm" data-profile-apply="${escapeHtml(c.code)}">Apply</button>
                </div>
              `
            )
            .join("");
    }
    if (viewName === "help") {
      const msg = `Hi ${CFG.storeName}, I need help with my order (522329).`;
      $("#help-whatsapp-btn").href = `https://wa.me/${formatWhatsAppTarget()}?text=${encodeURIComponent(msg)}`;
      $("#help-whatsapp-btn").textContent = `💬 WhatsApp: ${CFG.displayPhone}`;
      $("#help-email-btn").href = `mailto:${CFG.supportEmail}`;
    }
    if (viewName === "about") {
      const mapLink = CFG.shopMapUrl
        ? `<br /><a href="${escapeHtml(CFG.shopMapUrl)}" target="_blank" rel="noopener" style="color:#0C831F;font-weight:800;">📍 View Shop Location on Google Maps →</a>`
        : "";
      $("#about-contact-meta").innerHTML = `Phone / WhatsApp: ${escapeHtml(CFG.displayPhone)} &nbsp;•&nbsp; Email: ${escapeHtml(CFG.supportEmail)}<br />Delivery Zone: PIN 522329 (Pittalavanipalem &amp; nearby)${mapLink}`;
    }
  }

  function openAuthOrAccount() {
    if (state.currentUser) {
      const name = state.currentUser.name || "Customer";
      $("#account-avatar").textContent = name.trim().charAt(0).toUpperCase() || "U";
      $("#account-name").textContent = name;
      $("#account-phone").textContent = state.currentUser.phone || "";
      $("#account-email").textContent = state.currentUser.email || "No email added";
      $("#account-saved-address").value = state.currentUser.address || "";
      const myOrders = getCustomerOwnOrders();
      $("#profile-orders-sub").textContent = myOrders.length > 0
        ? `${myOrders.length} order${myOrders.length === 1 ? "" : "s"} placed`
        : "No orders yet";

      // Hide current-password field only if account has no password yet (Demo OTP user)
      const userRec = state.users.find((x) => x.phone === state.currentUser.phone);
      const hasPass = !!(userRec && (userRec.passwordHash || userRec.password));
      $("#current-password-wrap").classList.toggle("hidden", !hasPass);
      $("#cp-current").required = hasPass;
      $("#cp-current").value = "";
      $("#cp-new").value = "";
      $("#cp-confirm").value = "";
      $("#cp-error").classList.add("hidden");
      switchProfileView("home");
      openModal("#account-modal");
    } else {
      $("#otp-verify-box").classList.add("hidden");
      $("#otp-input").value = "";
      updateAuthFirstOfferBanner($("#login-phone").value);
      setAuthTab("login");
      openModal("#auth-modal");
    }
  }

  function saveCurrentUser(user) {
    state.currentUser = user;
    if (user) {
      saveJSON(KEYS.CURRENT_USER, user);
    } else {
      localStorage.removeItem(KEYS.CURRENT_USER);
    }
    renderAuthButton();
    renderLiveOffers();
    renderPromoCouponCard();
    renderCartUI();
  }

  // ---------- DRAWER & MODAL CONTROLS ----------
  function openCart() {
    $("#cart-backdrop").classList.remove("hidden");
    $("#cart-drawer").classList.remove("hidden");
    document.body.style.overflow = "hidden";
    renderCartUI();
  }

  function closeCart() {
    $("#cart-backdrop").classList.add("hidden");
    $("#cart-drawer").classList.add("hidden");
    document.body.style.overflow = "";
  }

  function openModal(modalId) {
    closeCart();
    $("#modal-backdrop").classList.remove("hidden");
    $$(".modal-card").forEach((m) => m.classList.add("hidden"));
    $(modalId).classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeAllModals() {
    $("#modal-backdrop").classList.add("hidden");
    $$(".modal-card").forEach((m) => m.classList.add("hidden"));
    document.body.style.overflow = "";
    stopTrackingListener();
  }

  // ---------- LOCATION MODAL ----------
  function openLocationModal() {
    const list = $("#area-list");
    list.innerHTML = (CFG.serviceAreas || [])
      .map(
        (area) => `
          <button type="button" class="area-option ${area === state.selectedArea ? "active" : ""}" data-select-area="${escapeHtml(area)}">
            <span>${escapeHtml(area)}</span>
            <span>${area === state.selectedArea ? "✓ Selected" : "Select"}</span>
          </button>
        `
      )
      .join("");
    openModal("#location-modal");
  }

  // ---------- PRODUCT DETAIL MODAL ----------
  function openProductModal(productId) {
    const veg = getProductById(productId);
    if (!veg) return;
    const renderBody = () => {
      const vIdx = getSelectedVariantIndex(veg);
      const variant = veg.variants[vIdx];
      const qty = getQty(veg.id, vIdx);
      const discount = getDiscountPct(variant.price, variant.mrp);
      $("#pm-badge").textContent = veg.badge || "100% Organic";

      const actionHtml = !veg.inStock
        ? `<button type="button" class="btn btn-soft" disabled style="color:#C62828;border-color:#F2BDBD;background:#FFF1F1;">Not Available</button>`
        : qty > 0
        ? `
          <div class="qty-stepper">
            <button type="button" data-pm-dec="${escapeHtml(veg.id)}" data-pm-v="${vIdx}">−</button>
            <span class="qty-val">${qty}</span>
            <button type="button" data-pm-inc="${escapeHtml(veg.id)}" data-pm-v="${vIdx}">+</button>
          </div>
        `
        : `<button type="button" class="btn btn-primary" data-pm-add="${escapeHtml(veg.id)}" data-pm-v="${vIdx}">ADD TO CART</button>`;

      $("#pm-body").innerHTML = `
        <div class="pm-layout">
          <div class="pm-visual" style="background:${escapeHtml(veg.accent || "#E8F5E9")}">
            ${renderVisualHTML(veg)}
          </div>
          <div class="pm-info">
            <h2>${escapeHtml(veg.name)}</h2>
            <div class="pm-local">${escapeHtml(veg.localName || "")}</div>
            <p class="pm-desc">${escapeHtml(veg.description || "Fresh organic produce picked directly from chemical-free partner farms.")}</p>
            <div class="pm-chips">
              ${(veg.highlights || ["Organic", "Zero Pesticides", "Fresh Harvest"]).map((h) => `<span class="pm-chip">✓ ${escapeHtml(h)}</span>`).join("")}
            </div>
            <div class="pm-meta">
              <strong>Farm:</strong> ${escapeHtml(veg.farmOrigin || "Local Organic Farm")} &nbsp;•&nbsp;
              <strong>Shelf life:</strong> ${escapeHtml(veg.shelfLife || "3–5 days")}
            </div>
            ${veg.inStock
              ? `<div class="avail-status in" style="font-size:13px;"><span class="avail-dot"></span> Available for 522329 delivery</div>`
              : `<div class="avail-status out" style="font-size:13px;"><span class="avail-dot"></span> Currently Not Available</div>`}
            <div class="variant-row">
              ${veg.variants
                .map(
                  (v, i) => `
                    <button type="button" class="variant-pill ${i === vIdx ? "active" : ""}" data-pm-variant="${i}">
                      ${escapeHtml(v.label)} · ${formatMoney(v.price)}
                    </button>
                  `
                )
                .join("")}
            </div>
            <div class="pm-action-bar">
              <div>
                <div style="font-size:22px;font-weight:800;">
                  ${formatMoney(variant.price)}
                  ${discount > 0 ? `<span style="font-size:12px;color:#2563EB;margin-left:6px;">${discount}% OFF</span>` : ""}
                </div>
                ${variant.mrp > variant.price ? `<div style="font-size:12px;color:#657768;text-decoration:line-through;">MRP ${formatMoney(variant.mrp)}</div>` : ""}
              </div>
              ${actionHtml}
            </div>
          </div>
        </div>
      `;

      // Bind modal internal buttons
      $$("#pm-body [data-pm-variant]").forEach((btn) =>
        btn.addEventListener("click", () => {
          state.selectedVariants[veg.id] = Number(btn.dataset.pmVariant);
          renderBody();
          renderCatalog();
        })
      );
      const addBtn = $("#pm-body [data-pm-add]");
      if (addBtn) {
        addBtn.addEventListener("click", () => {
          addToCart(veg.id, vIdx);
          renderBody();
        });
      }
      const incBtn = $("#pm-body [data-pm-inc]");
      if (incBtn) {
        incBtn.addEventListener("click", () => {
          updateQty(veg.id, vIdx, 1);
          renderBody();
        });
      }
      const decBtn = $("#pm-body [data-pm-dec]");
      if (decBtn) {
        decBtn.addEventListener("click", () => {
          updateQty(veg.id, vIdx, -1);
          renderBody();
        });
      }
    };

    renderBody();
    openModal("#product-modal");
  }

  // ---------- CHECKOUT FLOW (PREPAID ONLY) ----------
  function setCheckoutStep(step) {
    $("#checkout-address-form").classList.toggle("hidden", step !== 1);
    $("#checkout-payment-pane").classList.toggle("hidden", step !== 2);
    $("#checkout-success-pane").classList.toggle("hidden", step !== 3);

    [1, 2, 3].forEach((n) => {
      const el = $(`#c-step-${n}`);
      el.classList.remove("active", "done");
      if (n < step) el.classList.add("done");
      if (n === step) el.classList.add("active");
    });
  }

  function renderSlots() {
    $("#slot-grid").innerHTML = (CFG.deliverySlots || [])
      .map(
        (s) => `
          <button type="button" class="slot-card ${state.selectedSlotId === s.id ? "active" : ""}" data-slot-id="${escapeHtml(s.id)}">
            <div>
              <strong>${escapeHtml(s.label)}</strong>
              <small>${escapeHtml(s.sub)}</small>
            </div>
            ${s.badge ? `<span class="slot-badge">${escapeHtml(s.badge)}</span>` : ""}
          </button>
        `
      )
      .join("");
  }

  function openCheckout() {
    const summary = calculateCart();
    if (summary.totalItems === 0) return;
    if (summary.itemTotal < CFG.minOrderAmount) {
      showToast(`Minimum order is ${formatMoney(CFG.minOrderAmount)}`, "error");
      return;
    }

    const areaSel = $("#cust-area");
    areaSel.innerHTML = (CFG.serviceAreas || [])
      .map((a) => `<option value="${escapeHtml(a)}" ${a === state.selectedArea ? "selected" : ""}>${escapeHtml(a)}</option>`)
      .join("");

    renderSlots();
    // Auto-fill customer details if logged in
    if (state.currentUser) {
      if (!$("#cust-name").value) $("#cust-name").value = state.currentUser.name || "";
      if (!$("#cust-phone").value) $("#cust-phone").value = state.currentUser.phone || "";
      if (!$("#cust-address").value && state.currentUser.address) {
        $("#cust-address").value = state.currentUser.address;
      }
    }
    $("#step1-total").textContent = formatMoney(summary.grandTotal);
    $("#pay-amount-display").textContent = formatMoney(summary.grandTotal);
    $("#upi-utr-input").value = "";
    setCheckoutStep(1);
    openModal("#checkout-modal");
  }

  function buildUpiLink(amount, note) {
    const pa = encodeURIComponent(CFG.upiId);
    const pn = encodeURIComponent(CFG.upiPayeeName);
    const am = encodeURIComponent(Number(amount).toFixed(2));
    const tn = encodeURIComponent(note);
    return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
  }

  function updateUpiQr(upiLink) {
    const qrImg = $("#upi-qr-img");
    if (!qrImg) return;
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiLink)}`;
  }

  function buildWhatsAppOrderText(order) {
    const itemLines = order.items
      .map((it) => `• ${it.name} (${it.unit}) x ${it.qty} = ${formatMoney(it.lineTotal)}`)
      .join("\n");

    const lines = [
      `🌿 *NEW PREPAID ORDER — ${CFG.storeName}*`,
      `Order ID: *${order.id}*`,
      `Status: ${order.status}`,
      `Payment: ${order.paymentMethodLabel} (${order.paymentRef})`,
      ``,
      `*Items:*`,
      itemLines,
      ``,
      `Item Total: ${formatMoney(order.itemTotal)}`,
      order.couponDiscount > 0 ? `Coupon (${order.couponCode}): -${formatMoney(order.couponDiscount)}` : null,
      `Delivery: ${order.deliveryFee === 0 ? "FREE" : formatMoney(order.deliveryFee)}`,
      `Handling: ${formatMoney(order.handlingFee)}`,
      `*Grand Total Paid: ${formatMoney(order.grandTotal)}*`,
      ``,
      `*Customer Details:*`,
      `Name: ${order.customerName}`,
      `Phone: ${order.customerPhone}`,
      `Address: ${order.address}`,
      `Area: ${order.area}`,
      `Slot: ${order.slotLabel}`,
      order.note ? `Note: ${order.note}` : null
    ].filter(Boolean);

    return lines.join("\n");
  }

  function formatWhatsAppTarget() {
    const digits = String(CFG.whatsappNumber || "").replace(/\D/g, "");
    return digits.length === 10 ? `91${digits}` : digits;
  }

  function buildWhatsAppUrl(order) {
    return `https://wa.me/${formatWhatsAppTarget()}?text=${encodeURIComponent(buildWhatsAppOrderText(order))}`;
  }

  async function finalizePrepaidOrder(isDemo) {
    const summary = calculateCart();
    if (summary.totalItems === 0 || !state.checkoutDraft) return;

    const methodLabels = {
      upi: "UPI Prepaid",
      card: "Card Prepaid (Demo)",
      netbanking: `Net Banking - ${state.selectedBank} (Demo)`
    };

    const rawUtr = $("#upi-utr-input").value.trim().replace(/\s+/g, "");
    if (!isDemo && state.selectedPayMethod === "upi") {
      if (!rawUtr || !/^[A-Za-z0-9]{10,22}$/.test(rawUtr)) {
        showToast("Please enter a valid 12-digit UPI UTR / Transaction ID from your payment app.", "error");
        $("#upi-utr-input").focus();
        return;
      }
    }

    const orderId = generateOrderId();
    const slotObj = (CFG.deliverySlots || []).find((s) => s.id === state.selectedSlotId);

    const order = {
      id: orderId,
      createdAt: new Date().toLocaleString("en-IN"),
      status: isDemo ? "Paid (Demo Prepaid)" : "Payment Verification Pending",
      paymentMethod: state.selectedPayMethod,
      paymentMethodLabel: methodLabels[state.selectedPayMethod] || "Prepaid",
      paymentRef: isDemo ? `DEMO-${Math.floor(100000 + Math.random() * 900000)}` : rawUtr || `REF-${Date.now().toString().slice(-6)}`,
      prepaidOnly: true,
      accountPhone: state.currentUser && state.currentUser.phone ? normalizePhone(state.currentUser.phone) : "",
      customerName: state.checkoutDraft.name,
      customerPhone: state.checkoutDraft.phone,
      address: state.checkoutDraft.address,
      area: state.checkoutDraft.area,
      note: state.checkoutDraft.note,
      slotLabel: slotObj ? `${slotObj.label} (${slotObj.sub})` : "Express",
      items: summary.lines,
      itemTotal: summary.itemTotal,
      couponCode: summary.activeCoupon ? summary.activeCoupon.code : "",
      couponDiscount: summary.couponDiscount,
      deliveryFee: summary.deliveryFee,
      handlingFee: summary.handlingFee,
      grandTotal: summary.grandTotal
    };

    const confirmBtn = $("#confirm-paid-btn");
    const prevBtnText = confirmBtn ? confirmBtn.textContent : "";
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Booking Order...";
    }

    let cloudFailed = false;
    try {
      if (isCloudReady()) {
        const res = await window.GWOBackend.saveOrder(order);
        cloudFailed = handleCloudError(res, "Order saved locally — please send WhatsApp summary to confirm.");
      }
    } finally {
      if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.textContent = prevBtnText;
      }
    }

    state.orders.unshift(order);
    saveJSON(KEYS.ORDERS, state.orders);
    if (!state.currentUser || !state.currentUser.phone) {
      if (!Array.isArray(state.guestOrderIds)) state.guestOrderIds = [];
      if (!state.guestOrderIds.includes(order.id)) {
        state.guestOrderIds.unshift(order.id);
        saveJSON(KEYS.GUEST_ORDER_IDS, state.guestOrderIds);
      }
    }
    // Permanently remember this mobile number (hashed in cloud — zero PII exposed)
    markFirstOrderUsed(order.customerPhone);
    state.lastOrder = order;
    state.checkoutDraft = null;
    resetFeedbackForm();

    // Clear cart after successful booking
    state.cart = {};
    state.appliedCouponCode = "";
    localStorage.removeItem(KEYS.COUPON);
    saveJSON(KEYS.CART, state.cart);
    syncUI();

    // Render confirmation screen
    $("#success-order-summary").innerHTML = `
      <div><strong>Order ID:</strong> ${escapeHtml(order.id)}</div>
      <div><strong>Status:</strong> <span style="color:#0C831F;font-weight:800;">${escapeHtml(order.status)}</span></div>
      <div><strong>Payment:</strong> ${escapeHtml(order.paymentMethodLabel)} · Ref: <code>${escapeHtml(order.paymentRef)}</code></div>
      <div><strong>Delivery Slot:</strong> ${escapeHtml(order.slotLabel)}</div>
      <div><strong>Deliver To:</strong> ${escapeHtml(order.customerName)}, ${escapeHtml(order.address)}, ${escapeHtml(order.area)}</div>
      <div style="margin-top:8px;padding-top:8px;border-top:1px dashed #BCE3C1;">
        <strong>Items (${order.items.reduce((s, i) => s + i.qty, 0)}):</strong>
        ${order.items.map((i) => `${escapeHtml(i.name)} (${escapeHtml(i.unit)}) × ${i.qty}`).join(", ")}
      </div>
      <div style="margin-top:6px;font-size:16px;"><strong>Total Paid: ${formatMoney(order.grandTotal)}</strong></div>
      ${cloudFailed ? `<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#FFF4E5;color:#8A5300;font-size:12px;">⚠️ Cloud backup failed — please tap <strong>Send Order on WhatsApp</strong> below so we receive your order immediately.</div>` : ""}
    `;

    $("#whatsapp-order-btn").href = buildWhatsAppUrl(order);
    setCheckoutStep(3);
    showToast(cloudFailed ? `Order ${order.id} saved — send via WhatsApp!` : `Order ${order.id} booked!`);
  }

  // ---------- POST-ORDER REVIEW & VEGETABLE WISH ----------
  const RATING_LABELS = {
    1: "1 / 5 · Poor",
    2: "2 / 5 · Needs Work",
    3: "3 / 5 · Good",
    4: "4 / 5 · Very Good",
    5: "5 / 5 · Excellent"
  };

  function setStarRating(value) {
    state.selectedRating = Math.min(5, Math.max(1, Number(value) || 5));
    $$("#star-rating .star-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.star) <= state.selectedRating);
    });
    const txt = $("#star-text");
    if (txt) txt.textContent = RATING_LABELS[state.selectedRating];
  }

  function resetFeedbackForm() {
    setStarRating(5);
    if ($("#feedback-review-input")) $("#feedback-review-input").value = "";
    if ($("#feedback-wish-input")) $("#feedback-wish-input").value = "";
    if ($("#feedback-thanks")) $("#feedback-thanks").classList.add("hidden");
    if ($("#whatsapp-feedback-btn")) $("#whatsapp-feedback-btn").classList.add("hidden");
    if ($("#submit-feedback-btn")) {
      $("#submit-feedback-btn").disabled = false;
      $("#submit-feedback-btn").textContent = "Submit Review & Wish";
    }
  }

  function buildWhatsAppFeedbackUrl(fb) {
    const lines = [
      `⭐ *CUSTOMER REVIEW & WISH — ${CFG.storeName}*`,
      `Order ID: ${fb.orderId}`,
      `Customer: ${fb.customerName} (${fb.area})`,
      `Rating: ${"★".repeat(fb.rating)}${"☆".repeat(5 - fb.rating)} (${fb.rating}/5)`,
      fb.review ? `Review: ${fb.review}` : null,
      fb.wish ? `Vegetable Wish / Request: *${fb.wish}*` : null
    ].filter(Boolean);
    return `https://wa.me/${formatWhatsAppTarget()}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  // ---------- MY ORDERS (STRICTLY THIS CUSTOMER'S OWN ORDERS) ----------
  function renderCustomerOrdersHTML(ordersList) {
    if (!Array.isArray(ordersList) || ordersList.length === 0) {
      const hint = state.currentUser && state.currentUser.phone
        ? `No orders found for your account (+91 ${escapeHtml(normalizePhone(state.currentUser.phone))}) yet.`
        : "Place a prepaid organic vegetable order (or log in to see your saved account orders).";
      return `
        <div class="empty-cart">
          <div class="empty-emoji">📦</div>
          <h3>No orders yet</h3>
          <p>${hint}</p>
          <button type="button" class="btn btn-primary" data-close-modal>Start Shopping</button>
        </div>
      `;
    }
    return ordersList
      .map(
        (o) => `
          <div class="order-card">
            <div class="order-card-top">
              <div>
                <span class="order-id">${escapeHtml(o.id)}</span>
                <span class="order-meta"> · ${escapeHtml(o.createdAt)}</span>
              </div>
              <span class="order-status">${escapeHtml(o.status)}</span>
            </div>
            <div class="order-items-txt">
              ${o.items.map((i) => `${escapeHtml(i.name)} (${escapeHtml(i.unit)}) × ${i.qty}`).join(" · ")}
            </div>
            <div class="order-meta">
              ${escapeHtml(o.paymentMethodLabel)} · Ref: <strong>${escapeHtml(o.paymentRef)}</strong> · Slot: ${escapeHtml(o.slotLabel)}
            </div>
            <div class="order-card-bottom">
              <strong style="font-size:16px;">${formatMoney(o.grandTotal)}</strong>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" style="padding:7px 13px;font-size:13px;" data-track-order-id="${escapeHtml(o.id)}">📍 Track Live</button>
                <a href="${buildWhatsAppUrl(o)}" target="_blank" rel="noopener" class="btn btn-outline-sm">Send WhatsApp</a>
                <button type="button" class="btn btn-outline-sm" data-reorder-id="${escapeHtml(o.id)}">Reorder</button>
              </div>
            </div>
          </div>
        `
      )
      .join("");
  }

  function openOrdersModal() {
    const myOrders = getCustomerOwnOrders();
    const sub = $("#orders-modal-sub");
    if (sub) {
      sub.textContent = state.currentUser && state.currentUser.phone
        ? `Showing orders for ${state.currentUser.name} (+91 ${normalizePhone(state.currentUser.phone)}) only`
        : "Showing your guest orders on this device only — login to view your account orders";
    }
    $("#orders-modal-body").innerHTML = renderCustomerOrdersHTML(myOrders);
    openModal("#orders-modal");
  }

  // ---------- BLINKIT-STYLE LIVE ORDER & RIDER TRACKING (100% FREE!) ----------
  const TRACK_STEPS = [
    { key: "Payment Verification Pending", label: "Order Placed & Payment Check", sub: "Verifying your prepaid UPI payment" },
    { key: "Confirmed", label: "Order Confirmed", sub: "Farm team received your order" },
    { key: "Packed", label: "Freshly Packed", sub: "Hand-picked organic produce bagged" },
    { key: "Out for Delivery", label: "Out for Delivery", sub: "Rider is on the way to your doorstep" },
    { key: "Delivered", label: "Delivered", sub: "Enjoy your fresh organic veggies!" }
  ];

  function getStoreCoords() {
    const raw = String(CFG.shopMapUrl || "");
    const m = raw.match(/q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (m) return { lat: Number(m[1]), lng: Number(m[2]) };
    return { lat: 15.980139, lng: 80.631917 };
  }

  function buildTrackUrl(orderId) {
    try {
      const url = new URL(window.location.href);
      url.search = "";
      url.hash = "";
      url.searchParams.set("track", String(orderId || ""));
      return url.toString();
    } catch {
      return `${window.location.origin || ""}/?track=${encodeURIComponent(orderId || "")}`;
    }
  }

  function buildCustomerDispatchWhatsAppUrl(order, riderLoc = null) {
    const rawPhone = normalizePhone(order && order.customerPhone);
    const waTarget = rawPhone.length === 10 ? `91${rawPhone}` : formatWhatsAppTarget();
    const trackUrl = buildTrackUrl(order.id);
    const hasGps = riderLoc && typeof riderLoc.lat === "number" && typeof riderLoc.lng === "number";
    const lines = [
      `🛵 *${CFG.storeName} — Order Dispatched!*`,
      `Order ID: *${order.id}*`,
      `Status: *${order.status || "Out for Delivery"}*`,
      order.slotLabel ? `Delivery Slot: ${order.slotLabel}` : null,
      order.area ? `Area: ${order.area}` : null,
      ``,
      `📍 *Track Live Status & Delivery Map:*`,
      trackUrl,
      hasGps ? `` : null,
      hasGps ? `🗺️ *Delivery Rider Live GPS Pin:*` : null,
      hasGps ? `https://www.google.com/maps?q=${riderLoc.lat.toFixed(6)},${riderLoc.lng.toFixed(6)}` : null,
      ``,
      `Questions? Call/WhatsApp: ${CFG.displayPhone}`
    ].filter((x) => x !== null);
    return `https://wa.me/${waTarget}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  function getTrackStepIndex(status) {
    const s = String(status || "");
    if (s === "Paid (Demo Prepaid)") return 1;
    const idx = TRACK_STEPS.findIndex((st) => st.key === s);
    return idx >= 0 ? idx : 0;
  }

  function formatAgo(ms) {
    if (!ms) return "just now";
    const sec = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (sec < 10) return "just now";
    if (sec < 60) return `${sec}s ago`;
    const min = Math.round(sec / 60);
    if (min < 60) return `${min}m ago`;
    return new Date(ms).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  }

  function stopTrackingListener() {
    if (typeof state.trackUnsub === "function") {
      try { state.trackUnsub(); } catch {}
    }
    state.trackUnsub = null;
    state.activeTrackOrderId = "";
    if (state.trackMap) {
      try { state.trackMap.remove(); } catch {}
    }
    state.trackMap = null;
    state.trackRiderMarker = null;
  }

  function findLocalOrderById(orderId) {
    const id = String(orderId || "").trim();
    if (!id) return null;
    return (
      state.orders.find((o) => o.id === id) ||
      state.adminOrders.find((o) => o.id === id) ||
      (state.lastOrder && state.lastOrder.id === id ? state.lastOrder : null)
    );
  }

  function initOrUpdateTrackMap(trackData) {
    const canvas = $("#track-map-canvas");
    if (!canvas) return;
    if (!window.L) {
      canvas.innerHTML = `<div style="display:grid;place-items:center;height:100%;padding:16px;text-align:center;color:#3A4D3E;font-size:13px;">Live map loads when online (OpenStreetMap). Use the Google Maps link below.</div>`;
      return;
    }

    const store = getStoreCoords();
    const rider = trackData && trackData.riderLocation && typeof trackData.riderLocation.lat === "number"
      ? trackData.riderLocation
      : null;
    const center = rider ? [rider.lat, rider.lng] : [store.lat, store.lng];

    if (!state.trackMap) {
      state.trackMap = window.L.map(canvas, { zoomControl: true }).setView(center, rider ? 15 : 14);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap"
      }).addTo(state.trackMap);

      const storeIcon = window.L.divIcon({
        className: "",
        html: `<div class="track-store-marker" title="${escapeHtml(CFG.storeName)}">🌿</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      });
      window.L.marker([store.lat, store.lng], { icon: storeIcon })
        .addTo(state.trackMap)
        .bindPopup(`<strong>${escapeHtml(CFG.storeName)}</strong><br/>Main Center (522329)`);
    }

    if (rider) {
      const riderIcon = window.L.divIcon({
        className: "",
        html: `<div class="track-rider-marker" title="Delivery Rider">🛵</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });
      if (state.trackRiderMarker) {
        state.trackRiderMarker.setLatLng([rider.lat, rider.lng]);
      } else {
        state.trackRiderMarker = window.L.marker([rider.lat, rider.lng], { icon: riderIcon })
          .addTo(state.trackMap)
          .bindPopup("<strong>Delivery Rider</strong><br/>On the way!");
      }
      state.trackMap.setView([rider.lat, rider.lng], Math.max(state.trackMap.getZoom(), 15), { animate: true });
    }

    setTimeout(() => {
      if (state.trackMap) state.trackMap.invalidateSize();
    }, 180);
  }

  function renderTrackingView(trackData, notFound = false) {
    const body = $("#track-modal-body");
    if (!body) return;

    if (notFound || !trackData) {
      body.innerHTML = `
        <div class="empty-cart">
          <div class="empty-emoji">🔍</div>
          <h3>Order not found</h3>
          <p>Check the Order ID or ask our WhatsApp support for your live tracking link.</p>
          <a href="https://wa.me/${formatWhatsAppTarget()}?text=${encodeURIComponent(`Hi ${CFG.storeName}, please share tracking status for my order ${state.activeTrackOrderId || ""}.`)}" target="_blank" rel="noopener" class="btn btn-whatsapp">💬 Ask on WhatsApp</a>
        </div>
      `;
      return;
    }

    const orderId = trackData.orderId || trackData.id;
    const stepIdx = getTrackStepIndex(trackData.status);
    const isDelivered = trackData.status === "Delivered";
    const isOut = trackData.status === "Out for Delivery";
    const rider = trackData.riderLocation && typeof trackData.riderLocation.lat === "number"
      ? trackData.riderLocation
      : null;
    const store = getStoreCoords();
    const mapPinUrl = rider
      ? `https://www.google.com/maps?q=${rider.lat.toFixed(6)},${rider.lng.toFixed(6)}`
      : `https://www.google.com/maps?q=${store.lat.toFixed(6)},${store.lng.toFixed(6)}`;
    const trackUrl = buildTrackUrl(orderId);
    const itemCount = typeof trackData.itemCount === "number"
      ? trackData.itemCount
      : Array.isArray(trackData.items)
      ? trackData.items.reduce((s, i) => s + (Number(i.qty) || 0), 0)
      : 0;

    $("#track-modal-title").textContent = `Track ${orderId}`;
    $("#track-modal-sub").textContent = isCloudReady()
      ? "Live sync active · Updates automatically"
      : "Local preview · Enable Firebase for cross-device live updates";

    // Preserve existing map canvas if already mounted to prevent flicker on GPS updates!
    const existingCanvas = $("#track-map-canvas");
    if (existingCanvas && state.trackMap && $("#track-banner-status")) {
      $("#track-banner-status").textContent = trackData.status;
      $("#track-banner-el").classList.toggle("delivered", isDelivered);
      $("#track-live-label").textContent = isDelivered ? "COMPLETED" : rider ? "LIVE GPS" : isOut ? "ON THE WAY" : "LIVE";
      if ($("#track-map-status-txt")) {
        $("#track-map-status-txt").innerHTML = rider
          ? `🛵 Rider GPS updated <strong>${escapeHtml(formatAgo(rider.updatedAtMs || trackData.updatedAtMs))}</strong>`
          : isOut
          ? `📍 Dispatched from store — waiting for rider GPS share`
          : `🌿 Store pickup point: Pittalavanipalem Main Center (522329)`;
      }
      if ($("#track-gmaps-link")) $("#track-gmaps-link").href = mapPinUrl;
      if ($("#track-timeline-wrap")) {
        $("#track-timeline-wrap").innerHTML = TRACK_STEPS.map((st, idx) => {
          const cls = idx < stepIdx || isDelivered ? "done" : idx === stepIdx ? "current" : "pending";
          const icon = idx < stepIdx || isDelivered ? "✓" : idx + 1;
          return `
            <div class="track-step ${cls}">
              <span class="track-step-node">${icon}</span>
              <div class="track-step-content">
                <strong>${escapeHtml(st.label)}</strong>
                <small>${escapeHtml(st.sub)}</small>
              </div>
            </div>
          `;
        }).join("");
      }
      initOrUpdateTrackMap(trackData);
      return;
    }

    body.innerHTML = `
      <div class="track-hero-banner ${isDelivered ? "delivered" : ""}" id="track-banner-el">
        <div>
          <div class="track-hero-label">Order Status</div>
          <div class="track-hero-status" id="track-banner-status">${escapeHtml(trackData.status || "Order Placed")}</div>
          <div class="track-hero-sub">${escapeHtml(trackData.slotLabel || "Express Delivery")}${trackData.area ? ` · ${escapeHtml(trackData.area)}` : ""}</div>
        </div>
        <span class="track-live-pill">
          <span class="track-live-dot"></span>
          <span id="track-live-label">${isDelivered ? "COMPLETED" : rider ? "LIVE GPS" : isOut ? "ON THE WAY" : "LIVE"}</span>
        </span>
      </div>

      <div class="track-map-wrap">
        <div class="track-map-canvas" id="track-map-canvas"></div>
        <div class="track-map-footer">
          <span id="track-map-status-txt">${
            rider
              ? `🛵 Rider GPS updated <strong>${escapeHtml(formatAgo(rider.updatedAtMs || trackData.updatedAtMs))}</strong>`
              : isOut
              ? `📍 Dispatched from store — waiting for rider GPS share`
              : `🌿 Store pickup point: Pittalavanipalem Main Center (522329)`
          }</span>
          <a href="${escapeHtml(mapPinUrl)}" target="_blank" rel="noopener" id="track-gmaps-link" style="color:#0C831F;font-weight:800;text-decoration:none;">Open in Google Maps →</a>
        </div>
      </div>

      <div class="track-timeline" id="track-timeline-wrap">
        ${TRACK_STEPS.map((st, idx) => {
          const cls = idx < stepIdx || isDelivered ? "done" : idx === stepIdx ? "current" : "pending";
          const icon = idx < stepIdx || isDelivered ? "✓" : idx + 1;
          return `
            <div class="track-step ${cls}">
              <span class="track-step-node">${icon}</span>
              <div class="track-step-content">
                <strong>${escapeHtml(st.label)}</strong>
                <small>${escapeHtml(st.sub)}</small>
              </div>
            </div>
          `;
        }).join("")}
      </div>

      <div class="track-meta-grid">
        <div class="track-meta-card">
          <strong>Order ID</strong>
          <code>${escapeHtml(orderId)}</code>
        </div>
        <div class="track-meta-card">
          <strong>Items</strong>
          ${itemCount > 0 ? `${itemCount} ${itemCount === 1 ? "pack" : "packs"}` : "Organic veggies"}
        </div>
        <div class="track-meta-card">
          <strong>Support / Call</strong>
          <a href="tel:${escapeHtml(CFG.displayPhone)}" style="color:#0C831F;font-weight:800;text-decoration:none;">📞 ${escapeHtml(CFG.displayPhone)}</a>
        </div>
      </div>

      <div class="track-actions-row">
        <button type="button" class="btn btn-outline-sm" id="copy-track-link-btn" data-copy-track="${escapeHtml(trackUrl)}">🔗 Copy Tracking Link</button>
        <a href="https://wa.me/${formatWhatsAppTarget()}?text=${encodeURIComponent(`Hi ${CFG.storeName}, I'm checking on my order ${orderId}.`)}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding:7px 14px;font-size:13px;">💬 WhatsApp Store</a>
        <a href="tel:${escapeHtml(CFG.displayPhone)}" class="btn btn-soft" style="padding:7px 14px;font-size:13px;">📞 Call Store</a>
      </div>
    `;

    initOrUpdateTrackMap(trackData);
  }

  function openTrackingModal(orderId) {
    const cleanId = String(orderId || "").trim();
    if (!cleanId) return;

    stopTrackingListener();
    state.activeTrackOrderId = cleanId;
    openModal("#track-modal");

    const localOrder = findLocalOrderById(cleanId);
    if (localOrder) {
      const liveRider = localOrder.riderLocation || (state.riderWatchOrderId === cleanId ? state.riderLiveLoc : null);
      renderTrackingView({
        ...localOrder,
        orderId: localOrder.id,
        riderLocation: liveRider
      });
    } else if (isCloudReady() && window.GWOBackend.trackOrderById) {
      $("#track-modal-body").innerHTML = `<div class="empty-cart"><div class="empty-emoji">⏳</div><h3>Connecting to live tracker...</h3><p>Fetching latest status for <code>${escapeHtml(cleanId)}</code></p></div>`;
    } else {
      renderTrackingView(null, true);
      return;
    }

    if (isCloudReady() && window.GWOBackend.trackOrderById) {
      state.trackUnsub = window.GWOBackend.trackOrderById(
        cleanId,
        (data) => {
          if (state.activeTrackOrderId !== cleanId) return;
          if (!data && !localOrder) {
            renderTrackingView(null, true);
            return;
          }
          if (data) renderTrackingView(data);
        },
        () => {
          if (!localOrder) renderTrackingView(null, true);
        }
      );
    }
  }

  function stopRiderGps(showMsg = true) {
    if (state.riderWatchId !== null && navigator.geolocation) {
      try { navigator.geolocation.clearWatch(state.riderWatchId); } catch {}
    }
    state.riderWatchId = null;
    state.riderWatchOrderId = "";
    state.riderLastPushTs = 0;
    if (showMsg) showToast("Live rider GPS stopped.");
    if (state.adminUnlocked) renderAdminDashboard();
  }

  function startRiderGps(orderId) {
    if (!navigator.geolocation) {
      showToast("GPS is not supported on this device/browser.", "error");
      return;
    }
    if (state.riderWatchOrderId === orderId) {
      stopRiderGps(true);
      return;
    }
    stopRiderGps(false);

    state.riderWatchOrderId = orderId;
    state.riderLastPushTs = 0;
    showToast("Starting live GPS… keep this tab open while delivering.");

    const pushCoords = async (pos) => {
      const now = Date.now();
      // Throttle writes to once every 8 seconds (stays well within Firebase Spark free tier!)
      if (state.riderLastPushTs && now - state.riderLastPushTs < 8000) return;
      state.riderLastPushTs = now;

      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const loc = { lat, lng, updatedAtMs: now };
      state.riderLiveLoc = loc;

      const list = getAdminOrdersList();
      const order = list.find((o) => o.id === orderId);
      if (order) {
        order.status = "Out for Delivery";
        order.riderLocation = loc;
        if (!isCloudAdmin()) saveJSON(KEYS.ORDERS, state.orders);
      }

      if (isCloudAdmin() && window.GWOBackend.updateOrderLocation) {
        const res = await window.GWOBackend.updateOrderLocation(orderId, lat, lng, "Out for Delivery");
        if (handleCloudError(res, "Could not push live GPS to cloud.")) {
          stopRiderGps(false);
          return;
        }
      }

      if (state.activeTrackOrderId === orderId && order) {
        renderTrackingView({ ...order, orderId: order.id, riderLocation: loc });
      }
      if (state.adminUnlocked) renderAdminDashboard();
    };

    state.riderWatchId = navigator.geolocation.watchPosition(
      pushCoords,
      (err) => {
        showToast(`GPS error: ${err.message || "Allow location permission in browser."}`, "error");
        stopRiderGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    if (state.adminUnlocked) renderAdminDashboard();
  }

  // ---------- ADMIN PANEL ----------
  function renderAdminDashboard() {
    const adminOrders = getAdminOrdersList();
    const activeCount = state.catalog.filter(isVisibleToCustomer).length;
    const oosCount = state.catalog.filter((p) => !p.inStock).length;
    const revenue = adminOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);

    const syncBtn = $("#sync-catalog-cloud-btn");
    if (syncBtn) syncBtn.classList.toggle("hidden", !isCloudAdmin());

    $("#admin-stats").innerHTML = `
      <div class="stat-tile"><span>Total Veggies</span><strong>${state.catalog.length}</strong></div>
      <div class="stat-tile"><span>Visible</span><strong>${activeCount}</strong></div>
      <div class="stat-tile"><span>Out of Stock</span><strong>${oosCount}</strong></div>
      <div class="stat-tile"><span>Prepaid Orders</span><strong>${adminOrders.length}</strong></div>
      <div class="stat-tile"><span>Revenue</span><strong>${formatMoney(revenue)}</strong></div>
    `;

    // Catalog table
    const q = state.adminSearch.trim().toLowerCase();
    const rows = state.catalog.filter(
      (p) => !q || `${p.name} ${p.localName || ""} ${p.category}`.toLowerCase().includes(q)
    );

    $("#admin-catalog-tbody").innerHTML = rows
      .map((p) => {
        const visible = isVisibleToCustomer(p);
        const variantInputs = (p.variants || [])
          .map(
            (v, idx) => `
              <div class="variant-edit-row">
                <span class="variant-edit-label">${escapeHtml(v.label)}</span>
                <span title="Selling Price">₹</span>
                <input
                  type="number"
                  min="1"
                  class="price-mini-input"
                  value="${v.price}"
                  data-edit-price="${escapeHtml(p.id)}"
                  data-edit-vidx="${idx}"
                  aria-label="${escapeHtml(p.name)} ${escapeHtml(v.label)} price"
                />
                <span title="MRP">MRP</span>
                <input
                  type="number"
                  min="1"
                  class="price-mini-input"
                  value="${v.mrp}"
                  data-edit-mrp="${escapeHtml(p.id)}"
                  data-edit-vidx="${idx}"
                  aria-label="${escapeHtml(p.name)} ${escapeHtml(v.label)} MRP"
                />
              </div>
            `
          )
          .join("");

        return `
          <tr>
            <td>
              <strong>${escapeHtml(p.emoji || "🥬")} ${escapeHtml(p.name)}</strong>
              <div style="font-size:11px;color:#657768;">ID: <code>${escapeHtml(p.id)}</code></div>
            </td>
            <td>${escapeHtml(p.category)}</td>
            <td><div class="variant-edit-stack">${variantInputs}</div></td>
            <td>
              <button type="button" class="toggle-btn ${p.inStock ? "on" : "off"}" data-toggle-stock="${escapeHtml(p.id)}">
                ${p.inStock ? "● Available" : "● Not Available"}
              </button>
            </td>
            <td>
              <button type="button" class="toggle-btn ${visible ? "on" : "off"}" data-toggle-visible="${escapeHtml(p.id)}">
                ${visible ? "Shown" : "Hidden"}
              </button>
            </td>
            <td style="white-space:nowrap;">
              <label class="btn-outline-sm" style="cursor:pointer;margin-right:4px;padding:5px 9px;font-size:11.5px;" title="Upload your own real photo">
                📷 Photo
                <input type="file" accept="image/*" hidden data-upload-photo="${escapeHtml(p.id)}" />
              </label>
              <button type="button" class="btn-save-sm" data-save-price="${escapeHtml(p.id)}">Save</button>
              <button type="button" class="btn-danger-sm" data-delete-veg="${escapeHtml(p.id)}">Remove</button>
            </td>
          </tr>
        `;
      })
      .join("");

    // Admin Orders (Cloud Admin sees ALL orders; Local Mode sees this device's orders)
    const ordersEl = $("#admin-orders-list");
    if (adminOrders.length === 0) {
      ordersEl.innerHTML = `<div class="empty-cart"><div class="empty-emoji">📭</div><h3>No customer orders yet</h3><p>Prepaid orders placed through checkout will appear here.</p></div>`;
    } else {
      const statuses = ["Payment Verification Pending", "Paid (Demo Prepaid)", "Confirmed", "Packed", "Out for Delivery", "Delivered"];
      ordersEl.innerHTML = adminOrders
        .map(
          (o) => `
            <div class="order-card">
              <div class="order-card-top">
                <div><strong>${escapeHtml(o.id)}</strong> · ${escapeHtml(o.customerName)} (${escapeHtml(o.customerPhone)})</div>
                <select class="sort-select" data-order-status="${escapeHtml(o.id)}">
                  ${statuses.map((s) => `<option value="${escapeHtml(s)}" ${o.status === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                </select>
              </div>
              <div class="order-items-txt">${o.items.map((i) => `${escapeHtml(i.name)} (${escapeHtml(i.unit)}) × ${i.qty}`).join(" · ")}</div>
              <div class="order-meta">
                <strong>${formatMoney(o.grandTotal)}</strong> · ${escapeHtml(o.paymentMethodLabel)} (Ref: ${escapeHtml(o.paymentRef)}) · ${escapeHtml(o.address)}, ${escapeHtml(o.area)}
              </div>
              <div class="admin-order-actions">
                <button
                  type="button"
                  class="btn btn-outline-sm ${state.riderWatchOrderId === o.id ? "btn-gps-active" : ""}"
                  data-toggle-rider-gps="${escapeHtml(o.id)}"
                >${state.riderWatchOrderId === o.id ? "⏹ Stop Live GPS" : "🛵 Start Live GPS"}</button>
                <a
                  href="${buildCustomerDispatchWhatsAppUrl(o, o.riderLocation || (state.riderWatchOrderId === o.id ? state.riderLiveLoc : null))}"
                  target="_blank"
                  rel="noopener"
                  class="btn btn-whatsapp"
                  style="padding:6px 11px;font-size:12px;"
                >📲 Send Location on WhatsApp</a>
                <button
                  type="button"
                  class="btn btn-outline-sm"
                  data-track-order-id="${escapeHtml(o.id)}"
                >👁 Preview Track</button>
              </div>
            </div>
          `
        )
        .join("");
    }

    // Admin Offers List
    const offersEl = $("#admin-offers-list");
    if (offersEl) {
      if (state.offers.length === 0) {
        offersEl.innerHTML = `<div class="empty-cart"><div class="empty-emoji">🎁</div><h3>No offers created yet</h3><p>Use the form above to publish a live offer on your opening page.</p></div>`;
      } else {
        offersEl.innerHTML = state.offers
          .map(
            (o) => `
              <div class="order-card">
                <div class="order-card-top">
                  <div>
                    <strong>${escapeHtml(o.title)}</strong>
                    <span class="order-meta"> · ${escapeHtml(o.badge || "OFFER")}${o.couponCode ? ` · Code: <code>${escapeHtml(o.couponCode)}</code>` : ""}</span>
                  </div>
                  <div style="display:flex;gap:6px;align-items:center;">
                    <button type="button" class="toggle-btn ${o.enabled !== false ? "on" : "off"}" data-toggle-offer="${escapeHtml(o.id)}">
                      ${o.enabled !== false ? "Live" : "Hidden"}
                    </button>
                    <button type="button" class="btn-danger-sm" data-delete-offer="${escapeHtml(o.id)}">Delete</button>
                  </div>
                </div>
                <div class="order-items-txt">${escapeHtml(o.description)}</div>
                ${o.image ? `<div class="order-meta">📷 Custom photo included (shown in opening hero slideshow)</div>` : ""}
              </div>
            `
          )
          .join("");
      }
    }

    // Admin Reviews & Vegetable Wishes
    const fbEl = $("#admin-feedback-list");
    if (fbEl) {
      if (state.feedbacks.length === 0) {
        fbEl.innerHTML = `<div class="empty-cart"><div class="empty-emoji">💬</div><h3>No reviews or wishes yet</h3><p>Customer reviews and requested vegetables submitted after checkout will appear here.</p></div>`;
      } else {
        fbEl.innerHTML = state.feedbacks
          .map(
            (fb) => `
              <div class="order-card">
                <div class="order-card-top">
                  <div>
                    <strong>${escapeHtml(fb.customerName)}</strong>
                    <span class="order-meta"> · ${escapeHtml(fb.orderId)} · ${escapeHtml(fb.createdAt)}</span>
                  </div>
                  <span class="order-status" style="background:#FFF7E0;color:#B76E00;">${"★".repeat(fb.rating)}${"☆".repeat(5 - fb.rating)} (${fb.rating}/5)</span>
                </div>
                ${fb.review ? `<div class="order-items-txt"><strong>Review:</strong> ${escapeHtml(fb.review)}</div>` : `<div class="order-meta">No review text entered.</div>`}
                ${fb.wish ? `<div class="wish-pill">🥬 Requested Vegetable: ${escapeHtml(fb.wish)}</div>` : ""}
                <div class="order-meta" style="margin-top:6px;">Area: ${escapeHtml(fb.area || "522329")}</div>
              </div>
            `
          )
          .join("");
      }
    }

    // Settings preview
    const backendStatus = window.GWOBackend ? window.GWOBackend.getStatus() : "Local Mode";
    const isCloud = isCloudReady();
    const pinForm = $("#admin-change-pin-form");
    if (pinForm) pinForm.classList.toggle("hidden", isCloud);
    $("#admin-settings-card").innerHTML = `
      <div style="padding:10px 12px;border-radius:10px;margin-bottom:12px;font-weight:700;background:${isCloud ? "#EBF7EC" : "#FFF7E0"};color:${isCloud ? "#086316" : "#8A5300"};border:1px solid ${isCloud ? "#BCE3C1" : "#F5D88B"};">
        ${isCloud ? "☁️" : "💾"} Backend Status: ${escapeHtml(backendStatus)}
      </div>
      <h4 style="margin-top:0;">Current Business Settings (from <code>config.js</code>)</h4>
      <div><strong>App Name:</strong> ${escapeHtml(CFG.storeName)}</div>
      <div><strong>WhatsApp Number:</strong> <code>${escapeHtml(CFG.whatsappNumber)}</code> (${escapeHtml(CFG.displayPhone)})</div>
      <div><strong>UPI ID (Prepaid):</strong> <code>${escapeHtml(CFG.upiId)}</code></div>
      <div><strong>Payment Mode:</strong> Strictly Prepaid Only (No COD)</div>
      <div><strong>Delivery Charge:</strong> ${formatMoney(CFG.deliveryFee)} (Free above ${formatMoney(CFG.freeDeliveryAbove)})</div>
      ${
        isCloud
          ? `<div><strong>Admin Security:</strong> Firebase Auth Verified (${escapeHtml(state.adminCloudEmail || "Owner")}) · Rules enforced server-side</div>`
          : `<div><strong>Admin PIN (Local Mode):</strong> <code>${escapeHtml(getAdminPin())}</code></div>`
      }
      <hr style="border:none;border-top:1px solid #D9E6DB;margin:14px 0;" />
      <p style="margin:0;">
        <strong>How to update store details &amp; enable cloud security:</strong><br />
        1. Open <code>config.js</code> to update <code>whatsappNumber</code>, <code>displayPhone</code>, and <code>upiId</code>.<br />
        2. For full multi-device cloud sync &amp; server-enforced security, paste your Firebase keys in <code>config.js</code>, deploy <code>firestore.rules</code>, and follow <code>README.md</code>.<br />
        3. Use <strong>☁ Push All to Cloud</strong> in Vegetables Catalog once to upload your starter items.
      </p>
    `;
  }

  function csvCell(val) {
    const s = String(val ?? "").replace(/\r?\n/g, " ");
    return `"${s.replace(/"/g, '""')}"`;
  }

  function exportOrdersToExcel() {
    const ordersToExport = getAdminOrdersList();
    if (!ordersToExport || ordersToExport.length === 0) {
      showToast("No orders yet to export.", "error");
      return;
    }

    const headers = [
      "Order ID",
      "Date & Time",
      "Status",
      "Customer Name",
      "Mobile",
      "Address",
      "Delivery Area (522329)",
      "Delivery Slot",
      "Items",
      "Total Qty",
      "Item Total (Rs)",
      "Coupon Code",
      "Coupon Discount (Rs)",
      "Delivery Fee (Rs)",
      "Handling Fee (Rs)",
      "Grand Total (Rs)",
      "Payment Method",
      "UPI UTR / Ref",
      "Note"
    ];

    const rows = ordersToExport.map((o) => {
      const itemsText = (o.items || []).map((i) => `${i.name} (${i.unit}) x ${i.qty}`).join("; ");
      const totalQty = (o.items || []).reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
      return [
        o.id,
        o.createdAt,
        o.status,
        o.customerName,
        o.customerPhone,
        o.address,
        o.area,
        o.slotLabel,
        itemsText,
        totalQty,
        o.itemTotal,
        o.couponCode || "",
        o.couponDiscount || 0,
        o.deliveryFee || 0,
        o.handlingFee || 0,
        o.grandTotal,
        o.paymentMethodLabel,
        o.paymentRef,
        o.note || ""
      ].map(csvCell).join(",");
    });

    // UTF-8 BOM ensures Microsoft Excel opens symbols & Telugu names cleanly
    const csvContent = "\uFEFF" + [headers.map(csvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const today = new Date().toISOString().slice(0, 10);
    const a = document.createElement("a");
    a.href = url;
    a.download = `grow-with-organic-orders-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${ordersToExport.length} order(s) for Excel!`);
  }

  function exportCatalogFile() {
    const content = `window.INITIAL_CATEGORIES = ${JSON.stringify(state.categories, null, 2)};\n\nwindow.INITIAL_VEGETABLES = ${JSON.stringify(state.catalog, null, 2)};\n`;
    const blob = new Blob([content], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vegetables.js";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded updated vegetables.js!");
  }

  // ---------- EVENT DELEGATION ----------
  function bindEvents() {
    // Hero Carousel controls (prev/next/dots + pause on hover)
    const carousel = $("#hero-carousel");
    if (carousel) {
      carousel.addEventListener("mouseenter", stopHeroAutoSlide);
      carousel.addEventListener("mouseleave", startHeroAutoSlide);
    }
    const prevBtn = $("#hero-prev-btn");
    const nextBtn = $("#hero-next-btn");
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        showHeroSlide(state.heroSlideIndex - 1);
        startHeroAutoSlide();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        showHeroSlide(state.heroSlideIndex + 1);
        startHeroAutoSlide();
      });
    }
    const dotsWrap = $("#hero-dots");
    if (dotsWrap) {
      dotsWrap.addEventListener("click", (e) => {
        const d = e.target.closest("[data-hero-dot]");
        if (!d) return;
        showHeroSlide(Number(d.dataset.heroDot));
        startHeroAutoSlide();
      });
    }

    // Owner Publish New Offer (Admin → 🎁 Offers)
    const offerForm = $("#admin-offer-form");
    if (offerForm) {
      offerForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!state.adminUnlocked) {
          showToast("Owner Admin login required.", "error");
          return;
        }
        const badge = $("#offer-badge").value.trim().toUpperCase();
        const title = $("#offer-title").value.trim();
        const description = $("#offer-desc").value.trim();
        const couponCode = $("#offer-coupon").value.trim().toUpperCase();
        const theme = $("#offer-theme").value || "green";

        let imageData = "";
        const fInp = $("#offer-image");
        const file = fInp && fInp.files && fInp.files[0];
        if (file) {
          if (file.size > 5 * 1024 * 1024) {
            showToast("Please pick an offer image smaller than 5 MB (auto-compressed).", "error");
            return;
          }
          imageData = await prepareImageForSave(file, "offers", `offer-${Date.now()}`);
        }

        const offer = {
          id: `offer-${Date.now()}`,
          badge,
          title,
          description,
          couponCode,
          theme,
          enabled: true,
          image: imageData
        };

        if (isCloudAdmin()) {
          const res = await window.GWOBackend.saveOffer(offer);
          if (handleCloudError(res, "Failed to publish offer to cloud.")) return;
        }

        state.offers.unshift(offer);
        saveJSON(KEYS.OFFERS, state.offers);
        e.target.reset();
        renderLiveOffers();
        buildHeroCarousel();
        renderAdminDashboard();
        showToast(`Offer "${title}" published LIVE!`);
      });
    }

    const exportOffersBtn = $("#export-offers-btn");
    if (exportOffersBtn) {
      exportOffersBtn.addEventListener("click", async () => {
        const snippet = `initialOffers: ${JSON.stringify(state.offers, null, 2)}`;
        try {
          await navigator.clipboard.writeText(snippet);
          showToast("Copied offers snippet! Paste into config.js for Netlify.");
        } catch {
          showToast("Copy failed — open Console or edit config.js directly.", "error");
        }
      });
    }

    // Clean Sub Navigation Bar (Home · Shop · Categories · Locations · Contact)
    const subNav = $("#sub-nav");
    if (subNav) {
      subNav.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-subnav]");
        if (!btn) return;
        const target = btn.dataset.subnav;
        $$("#sub-nav .sub-nav-link").forEach((b) => b.classList.toggle("active", b === btn));

        if (target === "home") {
          if (document.body.classList.contains("search-mode")) exitSearchMode();
          state.activeCategory = "all";
          state.quickFilter = "all";
          syncUI();
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else if (target === "shop") {
          if (document.body.classList.contains("search-mode")) exitSearchMode();
          state.activeCategory = "all";
          syncUI();
          $("#catalog-start").scrollIntoView({ behavior: "smooth" });
        } else if (target === "categories") {
          if (document.body.classList.contains("search-mode")) exitSearchMode();
          $("#catalog-start").scrollIntoView({ behavior: "smooth" });
        } else if (target === "locations") {
          openLocationModal();
        } else if (target === "contact") {
          const footer = $(".dark-pro-footer");
          if (footer) footer.scrollIntoView({ behavior: "smooth" });
        }
      });
    }

    // Blinkit-style Top Search Mode + rotating placeholders
    const searchInput = $("#search-input");
    const searchClear = $("#search-clear");
    const searchBack = $("#search-back");
    const suggestBar = $("#search-suggest-bar");

    const searchHints = [
      'Search "tomato"',
      'Search "broccoli"',
      'Search "carrot"',
      'Search "mushroom"',
      'Search "gongura"',
      'Search "potato"',
      'Search "combo"'
    ];
    let hintIdx = 0;
    setInterval(() => {
      if (document.activeElement === searchInput || searchInput.value) return;
      hintIdx = (hintIdx + 1) % searchHints.length;
      searchInput.placeholder = searchHints[hintIdx];
    }, 2400);

    function enterSearchMode() {
      document.body.classList.add("search-mode");
      searchBack.classList.remove("hidden");
      suggestBar.classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function exitSearchMode() {
      state.searchQuery = "";
      searchInput.value = "";
      searchClear.classList.add("hidden");
      searchBack.classList.add("hidden");
      suggestBar.classList.add("hidden");
      document.body.classList.remove("search-mode");
      searchInput.blur();
      renderCatalog();
    }

    searchInput.addEventListener("focus", enterSearchMode);
    searchInput.addEventListener("input", () => {
      if (!document.body.classList.contains("search-mode")) enterSearchMode();
      state.searchQuery = searchInput.value;
      searchClear.classList.toggle("hidden", !state.searchQuery);
      renderCatalog();
    });
    searchClear.addEventListener("click", () => {
      state.searchQuery = "";
      searchInput.value = "";
      searchClear.classList.add("hidden");
      searchInput.focus();
      renderCatalog();
    });
    searchBack.addEventListener("click", exitSearchMode);

    // Popular search chips
    $$("#suggest-chips [data-search-term]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const term = chip.dataset.searchTerm;
        enterSearchMode();
        searchInput.value = term;
        state.searchQuery = term;
        searchClear.classList.remove("hidden");
        renderCatalog();
      });
    });

    // Escape exits search mode if active
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && document.body.classList.contains("search-mode")) {
        exitSearchMode();
      }
    });

    // Category click
    $("#category-strip").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.activeCategory = btn.dataset.cat;
      syncUI();
      $("#catalog-start").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Quick chips
    $("#quick-chips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-quick]");
      if (!btn) return;
      state.quickFilter = btn.dataset.quick;
      $$("#quick-chips .chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderCatalog();
    });

    // Sort
    $("#sort-select").addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderCatalog();
    });

    // Hero & Promo CTAs
    $("#shop-now-btn").addEventListener("click", () => {
      $("#catalog-start").scrollIntoView({ behavior: "smooth" });
    });
    $("#explore-combos-btn").addEventListener("click", () => {
      state.activeCategory = "combos";
      syncUI();
      $("#catalog-start").scrollIntoView({ behavior: "smooth" });
    });
    $("#see-all-combos-btn").addEventListener("click", () => {
      state.activeCategory = "combos";
      syncUI();
      $("#catalog-start").scrollIntoView({ behavior: "smooth" });
    });
    $$("[data-promo-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeCategory = btn.dataset.promoFilter;
        syncUI();
        $("#catalog-start").scrollIntoView({ behavior: "smooth" });
      });
    });
    $("#promo-coupon-btn").addEventListener("click", () => {
      const code = $("#promo-coupon-btn").dataset.activePromoCode || (hasUsedFirstOrder(getActiveCustomerPhone()) ? "ORGANIC10" : "FIRST50");
      state.appliedCouponCode = code;
      localStorage.setItem(KEYS.COUPON, code);
      renderCartUI();
      showToast(`Coupon ${code} saved for your cart!`);
    });

    // Reset filters
    $("#reset-filters-btn").addEventListener("click", () => {
      state.activeCategory = "all";
      state.quickFilter = "all";
      exitSearchMode();
      $$("#quick-chips .chip").forEach((c) => c.classList.toggle("active", c.dataset.quick === "all"));
      syncUI();
    });

    $("#brand-home").addEventListener("click", () => {
      if (document.body.classList.contains("search-mode")) exitSearchMode();
    });

    // Blinkit-style Mega Footer links & working Policy Modals
    const FOOTER_POLICIES = {
      about: {
        title: `About ${CFG.storeName}`,
        body: `<p><strong>${escapeHtml(CFG.storeName)}</strong> is a student-led local initiative delivering <strong>55+ farm-fresh, chemical-free vegetables and Andhra leafy greens</strong> directly across <strong>PIN 522329</strong> (Pittalavanipalem, Khajipalem, Manthenavaripalem, Peddapalle &amp; Siripudi).</p><p>We harvest/pack exact prepaid quantities to keep freshness high, prices fair, and waste zero.</p><p><strong>Contact:</strong> ${escapeHtml(CFG.displayPhone)} &nbsp;•&nbsp; ${escapeHtml(CFG.supportEmail)}</p>`
      },
      privacy: {
        title: "Privacy Policy",
        body: `<p>We collect only the details needed to deliver your vegetables: <strong>Name, Mobile Number, Delivery Address, and Order Items</strong>.</p><p>We never ask for bank PINs, card CVVs, OTPs, or Aadhaar numbers. Your details are never sold to third parties.</p>`
      },
      terms: {
        title: "Terms & Conditions",
        body: `<ul style="padding-left:18px;margin:0;"><li>All orders are strictly <strong>100% Prepaid via UPI</strong> (No Cash on Delivery).</li><li>Orders are confirmed after we verify payment in our bank/UPI app using the 12-digit UTR number.</li><li>Delivery is currently limited strictly to <strong>PIN 522329</strong> areas.</li><li>Prices may adjust slightly based on daily morning farm rates.</li></ul>`
      },
      returns: {
        title: "Returns & Refunds Policy",
        body: `<p>If any vegetable arrives <strong>damaged, spoiled, missing, or wrong weight</strong>, send a WhatsApp photo to <strong>${escapeHtml(CFG.displayPhone)}</strong> within <strong>2 hours of delivery</strong>.</p><p>We provide an <strong>instant UPI refund or free replacement</strong> in your next delivery slot — no hassle!</p>`
      },
      faqs: {
        title: "Frequently Asked Questions",
        body: `<p><strong>Why No Cash on Delivery?</strong><br/>Prepaid orders prevent wasted fresh produce and keep farm-direct prices fair.</p><p><strong>Where do you deliver?</strong><br/>Strictly inside <strong>PIN 522329</strong>: Pittalavanipalem, Khajipalem, Manthenavaripalem, Peddapalle &amp; Siripudi.</p><p><strong>Can I request a new vegetable?</strong><br/>Yes! Use the <strong>Wish Box</strong> after checkout or WhatsApp <strong>${escapeHtml(CFG.displayPhone)}</strong>.</p>`
      },
      security: {
        title: "Security & Payment Safety",
        body: `<p>Payments happen directly inside your own trusted UPI app (<strong>GPay, PhonePe, Paytm, or BHIM</strong>). No bank passwords or card details ever enter this website.</p><p>Always check the payee name before sending money and share your 12-digit UTR only on our official WhatsApp: <strong>${escapeHtml(CFG.displayPhone)}</strong>.</p>`
      },
      prepaid: {
        title: "How Prepaid UPI Ordering Works",
        body: `<ol style="padding-left:18px;margin:0;"><li>Add fresh vegetables using <strong>ADD</strong> / <strong>+1 −1</strong>.</li><li>Fill in your <strong>522329 address</strong> and delivery slot.</li><li>Pay exact amount using the <strong>QR code</strong>, <strong>UPI app link</strong>, or GPay number <strong>${escapeHtml(CFG.displayPhone)}</strong>.</li><li>Paste your <strong>12-digit UTR</strong> and tap <strong>Send Order on WhatsApp</strong>.</li></ol>`
      },
      developer: {
        title: "Developer & Founder",
        body: `<p><strong>Founder &amp; Builder:</strong> ${escapeHtml(CFG.ownerName)}</p><p><strong>Store:</strong> ${escapeHtml(CFG.storeName)} — Pittalavanipalem Main Center (522329)</p><p><strong>Email:</strong> ${escapeHtml(CFG.supportEmail)}</p><p><strong>Phone / WhatsApp:</strong> ${escapeHtml(CFG.displayPhone)}</p><p style="margin-bottom:0;">Built as a fast, mobile-first Progressive Web App (PWA) for chemical-free fresh vegetable delivery across Pittalavanipalem &amp; nearby 522329 villages.</p>`
      }
    };

    document.addEventListener("click", (e) => {
      const polBtn = e.target.closest("[data-footer-policy]");
      if (polBtn) {
        const info = FOOTER_POLICIES[polBtn.dataset.footerPolicy];
        if (info) {
          $("#ipm-title").textContent = info.title;
          $("#ipm-sub").textContent = `${CFG.storeName} · PIN 522329`;
          $("#ipm-body").innerHTML = info.body;
          openModal("#info-policy-modal");
        }
        return;
      }
      const actBtn = e.target.closest("[data-footer-action]");
      if (actBtn) {
        const act = actBtn.dataset.footerAction;
        if (act === "areas") openLocationModal();
        else if (act === "orders") openOrdersModal();
        else if (act === "cart") openCart();
        else if (act === "login") openAuthOrAccount();
        else if (act === "offers") {
          const el = $("#live-offers-wrap");
          if (el && !el.classList.contains("hidden")) el.scrollIntoView({ behavior: "smooth" });
          else window.scrollTo({ top: 0, behavior: "smooth" });
        } else if (act === "combos") {
          state.activeCategory = "combos";
          syncUI();
          $("#catalog-start").scrollIntoView({ behavior: "smooth" });
        } else if (act === "contact") {
          window.open(`https://wa.me/${formatWhatsAppTarget()}?text=${encodeURIComponent(`Hi ${CFG.storeName}, I have a question about an order.`)}`, "_blank", "noopener");
        }
        return;
      }
      const catBtn = e.target.closest("[data-footer-cat]");
      if (catBtn) {
        state.activeCategory = catBtn.dataset.footerCat;
        if (document.body.classList.contains("search-mode")) exitSearchMode();
        syncUI();
        $("#catalog-start").scrollIntoView({ behavior: "smooth" });
        return;
      }
      const srchBtn = e.target.closest("[data-footer-search]");
      if (srchBtn) {
        const term = srchBtn.dataset.footerSearch;
        enterSearchMode();
        $("#search-input").value = term;
        state.searchQuery = term;
        $("#search-clear").classList.remove("hidden");
        renderCatalog();
        return;
      }
    });

    // Global product card & cart stepper clicks
    document.addEventListener("click", (e) => {
      const addBtn = e.target.closest("[data-add-product]");
      if (addBtn) {
        animateAddToCart(addBtn.dataset.addProduct, addBtn);
        addToCart(addBtn.dataset.addProduct, Number(addBtn.dataset.addVariant));
        return;
      }
      const incBtn = e.target.closest("[data-inc-product]");
      if (incBtn) {
        animateAddToCart(incBtn.dataset.incProduct, incBtn);
        updateQty(incBtn.dataset.incProduct, Number(incBtn.dataset.incVariant), 1);
        return;
      }
      const decBtn = e.target.closest("[data-dec-product]");
      if (decBtn) {
        updateQty(decBtn.dataset.decProduct, Number(decBtn.dataset.decVariant), -1);
        return;
      }
      const varBtn = e.target.closest("[data-variant-product]");
      if (varBtn) {
        state.selectedVariants[varBtn.dataset.variantProduct] = Number(varBtn.dataset.variantIndex);
        renderCatalog();
        return;
      }
      const openProd = e.target.closest("[data-open-product]");
      if (openProd) {
        openProductModal(openProd.dataset.openProduct);
        return;
      }
      const closeModalBtn = e.target.closest("[data-close-modal]");
      if (closeModalBtn) {
        closeAllModals();
        return;
      }
      const areaBtn = e.target.closest("[data-select-area]");
      if (areaBtn) {
        state.selectedArea = areaBtn.dataset.selectArea;
        localStorage.setItem(KEYS.AREA, state.selectedArea);
        $("#header-area-text").textContent = state.selectedArea;
        closeAllModals();
        showToast(`Delivery area set to ${state.selectedArea}`);
        return;
      }
      const applyChip = e.target.closest("[data-apply-code]");
      if (applyChip) {
        applyCoupon(applyChip.dataset.applyCode);
        return;
      }
      const slotBtn = e.target.closest("[data-slot-id]");
      if (slotBtn) {
        state.selectedSlotId = slotBtn.dataset.slotId;
        renderSlots();
        return;
      }
      const trackBtn = e.target.closest("[data-track-order-id]");
      if (trackBtn) {
        openTrackingModal(trackBtn.dataset.trackOrderId);
        return;
      }
      const copyTrackBtn = e.target.closest("[data-copy-track]");
      if (copyTrackBtn) {
        const link = copyTrackBtn.dataset.copyTrack;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link)
            .then(() => showToast("Live tracking link copied!"))
            .catch(() => showToast(link));
        } else {
          showToast(link);
        }
        return;
      }
      const reorderBtn = e.target.closest("[data-reorder-id]");
      if (reorderBtn) {
        const ord = getCustomerOwnOrders().find((o) => o.id === reorderBtn.dataset.reorderId);
        if (ord) {
          ord.items.forEach((it) => {
            const p = getProductById(it.productId);
            if (p && p.inStock && isVisibleToCustomer(p)) {
              const key = cartKey(it.productId, it.variantIndex);
              state.cart[key] = { productId: it.productId, variantIndex: it.variantIndex, qty: it.qty };
            }
          });
          saveJSON(KEYS.CART, state.cart);
          syncUI();
          closeAllModals();
          openCart();
          showToast("Items added back to cart!");
        }
        return;
      }
    });

    // Cart Drawer triggers
    $("#cart-header-btn").addEventListener("click", openCart);
    $("#sticky-cart-trigger").addEventListener("click", openCart);
    $("#close-cart-btn").addEventListener("click", closeCart);
    $("#cart-backdrop").addEventListener("click", closeCart);
    $("#empty-cart-shop-btn").addEventListener("click", closeCart);
    $("#clear-cart-btn").addEventListener("click", clearCart);

    // Coupons
    $("#apply-coupon-btn").addEventListener("click", () => {
      applyCoupon($("#coupon-input").value.trim().toUpperCase());
    });
    $("#remove-coupon-btn").addEventListener("click", () => {
      state.appliedCouponCode = "";
      localStorage.removeItem(KEYS.COUPON);
      $("#coupon-input").value = "";
      renderCartUI();
      showToast("Coupon removed");
    });

    // Header modals
    $("#location-btn").addEventListener("click", openLocationModal);
    $("#orders-btn").addEventListener("click", openOrdersModal);
    $("#auth-btn").addEventListener("click", openAuthOrAccount);
    $("#modal-backdrop").addEventListener("click", (e) => {
      if (e.target === $("#modal-backdrop")) closeAllModals();
    });

    // Auth Tabs
    $$(".auth-tab").forEach((tab) => {
      tab.addEventListener("click", () => setAuthTab(tab.dataset.authTab));
    });

    // Sign Up Submit (passwords stored as salted SHA-256 hash — never plaintext!)
    $("#signup-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("#signup-name").value.trim();
      const phone = $("#signup-phone").value.trim();
      const email = $("#signup-email").value.trim();
      const password = $("#signup-password").value;
      const err = $("#signup-error");

      if (state.users.some((u) => u.phone === phone)) {
        err.textContent = "This mobile number is already registered. Please Login instead.";
        err.classList.remove("hidden");
        return;
      }

      const passwordSalt = generateSaltHex();
      const passwordHash = await hashLocalPassword(password, passwordSalt);
      const newUser = { name, phone, email, passwordSalt, passwordHash, address: "" };
      state.users.push(newUser);
      saveJSON(KEYS.USERS, state.users);
      saveCurrentUser({ name, phone, email, address: "" });
      e.target.reset();
      closeAllModals();
      showToast(`Welcome, ${name.split(" ")[0]}! Account created.`);
    });

    // Login Submit
    $("#login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const phone = $("#login-phone").value.trim();
      const password = $("#login-password").value;
      const err = $("#login-error");

      const candidate = state.users.find((u) => u.phone === phone);
      const valid = candidate && (await verifyLocalPassword(candidate, password));
      if (!valid) {
        err.textContent = "Invalid mobile number or password. New user? Switch to Sign Up.";
        err.classList.remove("hidden");
        return;
      }

      saveCurrentUser({
        name: candidate.name,
        phone: candidate.phone,
        email: candidate.email || "",
        address: candidate.address || ""
      });
      e.target.reset();
      closeAllModals();
      showToast(`Welcome back, ${candidate.name.split(" ")[0]}!`);
    });

    // Demo OTP Quick Login
    $("#demo-otp-btn").addEventListener("click", () => {
      const phone = $("#login-phone").value.trim();
      const err = $("#login-error");
      if (!/^[0-9]{10}$/.test(phone)) {
        err.textContent = "Enter your 10-digit mobile number above first to get a Demo OTP.";
        err.classList.remove("hidden");
        $("#login-phone").focus();
        return;
      }
      err.classList.add("hidden");
      state.pendingOtp = String(Math.floor(1000 + Math.random() * 9000));
      state.pendingOtpPhone = phone;
      $("#otp-hint-text").innerHTML = `Demo OTP sent! Enter <strong>${state.pendingOtp}</strong> to log in:`;
      $("#otp-verify-box").classList.remove("hidden");
      $("#otp-input").focus();
      showToast(`Your Demo OTP is ${state.pendingOtp}`);
    });

    $("#verify-otp-btn").addEventListener("click", () => {
      const entered = $("#otp-input").value.trim();
      const err = $("#login-error");
      if (!state.pendingOtp || entered !== state.pendingOtp) {
        err.textContent = "Incorrect OTP. Please enter the 4-digit Demo OTP shown above.";
        err.classList.remove("hidden");
        return;
      }
      err.classList.add("hidden");
      let user = state.users.find((u) => u.phone === state.pendingOtpPhone);
      if (!user) {
        user = {
          name: `Customer ${state.pendingOtpPhone.slice(-4)}`,
          phone: state.pendingOtpPhone,
          email: "",
          password: "",
          address: ""
        };
        state.users.push(user);
        saveJSON(KEYS.USERS, state.users);
      }
      saveCurrentUser({ name: user.name, phone: user.phone, email: user.email || "", address: user.address || "" });
      state.pendingOtp = null;
      $("#otp-verify-box").classList.add("hidden");
      closeAllModals();
      showToast(`Logged in as ${user.name}!`);
    });

    // Myntra-style Profile Hub navigation & actions
    $("#account-modal").addEventListener("click", (e) => {
      const viewBtn = e.target.closest("[data-profile-view]");
      if (viewBtn) {
        switchProfileView(viewBtn.dataset.profileView);
        return;
      }
      const cpBtn = e.target.closest("[data-profile-apply]");
      if (cpBtn) {
        applyCoupon(cpBtn.dataset.profileApply);
        closeAllModals();
        openCart();
      }
    });

    $("#edit-profile-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!state.currentUser) return;
      const newName = $("#ep-name").value.trim();
      const newEmail = $("#ep-email").value.trim();
      if (!newName) return;
      state.currentUser.name = newName;
      state.currentUser.email = newEmail;
      saveCurrentUser(state.currentUser);
      const u = state.users.find((x) => x.phone === state.currentUser.phone);
      if (u) {
        u.name = newName;
        u.email = newEmail;
        saveJSON(KEYS.USERS, state.users);
      }
      $("#account-name").textContent = newName;
      $("#account-email").textContent = newEmail || "No email added";
      $("#account-avatar").textContent = newName.charAt(0).toUpperCase() || "U";
      switchProfileView("home");
      showToast("Profile updated!");
    });

    $("#return-request-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const orderId = $("#ret-order-id").value.trim();
      const reason = $("#ret-reason").value;
      const details = $("#ret-details").value.trim();
      const ph = state.currentUser ? state.currentUser.phone : "Customer";
      const nm = state.currentUser ? state.currentUser.name : "Customer";
      const msg = [
        `↩️ *RETURN / REFUND REQUEST — ${CFG.storeName}*`,
        `Order ID: ${orderId}`,
        `Customer: ${nm} (${ph})`,
        `Reason: ${reason}`,
        `Details: ${details}`,
        `(I will attach a photo of the item in this chat.)`
      ].join("\n");
      const url = `https://wa.me/${formatWhatsAppTarget()}?text=${encodeURIComponent(msg)}`;
      window.open(url, "_blank", "noopener");
      e.target.reset();
      showToast("Return/Refund request opened in WhatsApp!");
    });

    // Account: Save Address
    $("#account-address-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!state.currentUser) return;
      const addr = $("#account-saved-address").value.trim();
      state.currentUser.address = addr;
      saveCurrentUser(state.currentUser);
      const u = state.users.find((x) => x.phone === state.currentUser.phone);
      if (u) {
        u.address = addr;
        saveJSON(KEYS.USERS, state.users);
      }
      showToast("Saved address updated!");
    });

    $("#account-orders-btn").addEventListener("click", () => switchProfileView("orders"));

    // Change Customer Login Password
    $("#change-password-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.currentUser) return;
      const err = $("#cp-error");
      const currentPw = $("#cp-current").value;
      const newPw = $("#cp-new").value;
      const confirmPw = $("#cp-confirm").value;

      const userRec = state.users.find((x) => x.phone === state.currentUser.phone);
      if (!userRec) {
        err.textContent = "Account not found. Please log in again.";
        err.classList.remove("hidden");
        return;
      }
      if ((userRec.passwordHash || userRec.password) && !(await verifyLocalPassword(userRec, currentPw))) {
        err.textContent = "Current password is incorrect.";
        err.classList.remove("hidden");
        return;
      }
      if (newPw.length < 4) {
        err.textContent = "New password must be at least 4 characters.";
        err.classList.remove("hidden");
        return;
      }
      if (newPw !== confirmPw) {
        err.textContent = "New password and confirm password do not match.";
        err.classList.remove("hidden");
        return;
      }

      const salt = generateSaltHex();
      userRec.passwordSalt = salt;
      userRec.passwordHash = await hashLocalPassword(newPw, salt);
      delete userRec.password;
      saveJSON(KEYS.USERS, state.users);
      e.target.reset();
      err.classList.add("hidden");
      $("#current-password-wrap").classList.remove("hidden");
      $("#cp-current").required = true;
      showToast("Login password updated successfully!");
    });

    // Live check FIRST50 eligibility while typing mobile on Login/Sign Up
    $("#login-phone").addEventListener("input", (e) => updateAuthFirstOfferBanner(e.target.value));
    $("#signup-phone").addEventListener("input", (e) => updateAuthFirstOfferBanner(e.target.value));

    // Forgot Password / Recovery flow (STRICTLY sends code to customer's own mobile number!)
    $("#open-forgot-btn").addEventListener("click", openForgotForm);
    $("#back-to-login-btn").addEventListener("click", () => {
      clearPendingResetState();
      setAuthTab("login");
    });
    $("#forgot-phone").addEventListener("input", () => {
      updateForgotTargetPreview($("#forgot-phone").value.trim());
    });

    $("#forgot-send-code-btn").addEventListener("click", async () => {
      const phone = normalizePhone($("#forgot-phone").value.trim());
      const err = $("#forgot-error");
      const sendBtn = $("#forgot-send-code-btn");

      if (phone.length !== 10 || !/^[0-9]{10}$/.test(phone)) {
        err.textContent = "Please enter your valid 10-digit registered mobile number.";
        err.classList.remove("hidden");
        $("#forgot-phone").focus();
        return;
      }

      const now = Date.now();
      if (state.pendingResetLastSentTs && now - state.pendingResetLastSentTs < 30000) {
        const waitSec = Math.ceil((30000 - (now - state.pendingResetLastSentTs)) / 1000);
        err.textContent = `Please wait ${waitSec}s before requesting another code.`;
        err.classList.remove("hidden");
        return;
      }

      const user = state.users.find((u) => normalizePhone(u.phone) === phone);
      if (!user) {
        err.textContent = "No account found for this mobile number on this device. Please Sign Up first.";
        err.classList.remove("hidden");
        return;
      }

      err.classList.add("hidden");
      clearPendingResetState();
      state.pendingResetPhone = phone;
      state.pendingResetLastSentTs = now;
      const waTarget = `91${phone}`; // ALWAYS the customer's registered number — never CFG.whatsappNumber

      // Mode 1: Real Direct Automatic WhatsApp Cloud API (via Cloudflare Worker)
      if (isDirectOtpConfigured()) {
        const prevTxt = sendBtn.textContent;
        sendBtn.disabled = true;
        sendBtn.textContent = "Sending directly to WhatsApp...";
        try {
          const resp = await fetch(CFG.whatsappOtp.endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "send", phone: waTarget, storeName: CFG.storeName })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok || !data.token) {
            throw new Error(data.error || "Could not deliver OTP to WhatsApp.");
          }
          state.pendingResetMode = "api";
          state.pendingResetToken = data.token;
          state.pendingResetExpiresAt = Date.now() + (Number(data.expiresIn) || 300) * 1000;
          $("#forgot-code-hint").innerHTML = `✅ 6-digit verification code sent directly to your WhatsApp <strong>+91 ${escapeHtml(phone)}</strong> (valid 5 min).`;
          $("#forgot-code-fields").classList.remove("hidden");
          $("#forgot-code-input").value = "";
          $("#forgot-code-input").focus();
          showToast(`OTP sent directly to +91 ${phone}!`);
        } catch (apiErr) {
          state.pendingResetLastSentTs = 0;
          err.textContent = apiErr.message || "Failed to send verification code directly. Try again.";
          err.classList.remove("hidden");
        } finally {
          sendBtn.disabled = false;
          sendBtn.textContent = prevTxt;
        }
        return;
      }

      // Mode 2: Free Fallback — opens wa.me strictly to the CUSTOMER's own number (+91 <phone>)
      const code = generateSecureOtp6();
      state.pendingResetMode = "wa_link";
      state.pendingResetCode = code;
      state.pendingResetExpiresAt = Date.now() + 5 * 60 * 1000;
      state.pendingResetAttempts = 0;

      const waMsg = `🌿 *${CFG.storeName}* — Password Reset Code\nYour 6-digit verification code for +91 ${phone} is: *${code}*\n\nValid for 5 minutes. Do not share this code with anyone.`;
      const waUrl = `https://wa.me/${waTarget}?text=${encodeURIComponent(waMsg)}`;
      window.open(waUrl, "_blank", "noopener");

      $("#forgot-code-hint").innerHTML = `Verification code prepared for <strong>YOUR WhatsApp (+91 ${escapeHtml(phone)})</strong> — expires in 5 min. Tap Send in WhatsApp, then enter the 6-digit code below. <a href="${waUrl}" target="_blank" rel="noopener" style="color:#0C831F;font-weight:800;text-decoration:underline;">Open WhatsApp again</a>`;
      $("#forgot-code-fields").classList.remove("hidden");
      $("#forgot-code-input").value = "";
      $("#forgot-code-input").focus();
      showToast(`WhatsApp opened to your number (+91 ${phone})!`);
    });

    $("#forgot-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = $("#forgot-error");
      const code = $("#forgot-code-input").value.replace(/\D/g, "");
      const newPw = $("#forgot-new-pass").value;
      const confirmPw = $("#forgot-confirm-pass").value;

      if (!state.pendingResetPhone || !state.pendingResetMode) {
        err.textContent = "Please request a verification code first.";
        err.classList.remove("hidden");
        return;
      }
      if (state.pendingResetExpiresAt && Date.now() > state.pendingResetExpiresAt) {
        clearPendingResetState();
        err.textContent = "Verification code expired (5 min limit). Please request a new code.";
        err.classList.remove("hidden");
        return;
      }
      if (code.length !== 6) {
        err.textContent = "Enter the full 6-digit verification code from your WhatsApp.";
        err.classList.remove("hidden");
        return;
      }
      if (newPw.length < 4) {
        err.textContent = "New password must be at least 4 characters.";
        err.classList.remove("hidden");
        return;
      }
      if (newPw !== confirmPw) {
        err.textContent = "New password and confirm password do not match.";
        err.classList.remove("hidden");
        return;
      }

      if (state.pendingResetMode === "api") {
        try {
          const resp = await fetch(CFG.whatsappOtp.endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "verify",
              phone: `91${state.pendingResetPhone}`,
              code,
              token: state.pendingResetToken
            })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok || !data.verified) {
            err.textContent = data.error || "Incorrect verification code. Check your WhatsApp message.";
            err.classList.remove("hidden");
            return;
          }
        } catch {
          err.textContent = "Could not verify code right now. Please check your internet connection.";
          err.classList.remove("hidden");
          return;
        }
      } else {
        if (state.pendingResetAttempts >= 5) {
          clearPendingResetState();
          err.textContent = "Too many wrong attempts. Please request a new verification code.";
          err.classList.remove("hidden");
          return;
        }
        if (!state.pendingResetCode || code !== state.pendingResetCode) {
          state.pendingResetAttempts += 1;
          err.textContent = `Incorrect code. Check the 6-digit code sent to +91 ${state.pendingResetPhone} (${Math.max(0, 5 - state.pendingResetAttempts)} tries left).`;
          err.classList.remove("hidden");
          return;
        }
      }

      const user = state.users.find((u) => normalizePhone(u.phone) === state.pendingResetPhone);
      if (!user) {
        err.textContent = "Account not found.";
        err.classList.remove("hidden");
        return;
      }

      const salt = generateSaltHex();
      user.passwordSalt = salt;
      user.passwordHash = await hashLocalPassword(newPw, salt);
      delete user.password;
      saveJSON(KEYS.USERS, state.users);
      saveCurrentUser({ name: user.name, phone: user.phone, email: user.email || "", address: user.address || "" });
      clearPendingResetState();
      e.target.reset();
      err.classList.add("hidden");
      closeAllModals();
      showToast(`Password reset! Logged in as ${user.name}.`);
    });

    // Customer Log Out
    $("#logout-btn").addEventListener("click", () => {
      saveCurrentUser(null);
      state.checkoutDraft = null;
      syncUI();
      closeAllModals();
      showToast("You have been logged out.");
    });

    // Checkout flow
    $("#proceed-checkout-btn").addEventListener("click", openCheckout);
    $("#checkout-address-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const typedPhone = normalizePhone($("#cust-phone").value.trim());
      state.checkoutDraft = {
        name: $("#cust-name").value.trim(),
        phone: typedPhone,
        address: $("#cust-address").value.trim(),
        area: $("#cust-area").value,
        note: $("#cust-note").value.trim()
      };

      // Enforce FIRST50 once-per-mobile-number check (local + hashed cloud check — zero PII leaked!)
      if (state.appliedCouponCode) {
        const appliedObj = (CFG.coupons || []).find(
          (x) => x.code.toUpperCase() === state.appliedCouponCode.toUpperCase()
        );
        if (appliedObj && isCouponFirstOrderOnly(appliedObj)) {
          let alreadyUsed = hasUsedFirstOrder(typedPhone);
          if (!alreadyUsed && isCloudReady() && window.GWOBackend.hasPhoneUsedFirstOrder) {
            alreadyUsed = await window.GWOBackend.hasPhoneUsedFirstOrder(typedPhone);
            if (alreadyUsed && !state.usedFirstPhones.includes(typedPhone)) {
              state.usedFirstPhones.push(typedPhone);
              saveJSON(KEYS.USED_FIRST_PHONES, state.usedFirstPhones);
            }
          }
          if (alreadyUsed) {
            state.appliedCouponCode = "";
            localStorage.removeItem(KEYS.COUPON);
            renderCartUI();
            renderLiveOffers();
            renderPromoCouponCard();
            showToast(`${appliedObj.code} was already used on ${typedPhone}. Total updated without it.`, "error");
          }
        }
      }

      const summary = calculateCart();
      const upiLink = buildUpiLink(summary.grandTotal, `${CFG.storeName} Order`);
      $("#pay-amount-display").textContent = formatMoney(summary.grandTotal);
      $("#upi-deep-link").href = upiLink;
      updateUpiQr(upiLink);
      setCheckoutStep(2);
    });
    $("#back-to-address-btn").addEventListener("click", () => setCheckoutStep(1));

    // Payment methods
    $$(".pay-method[data-method]").forEach((label) => {
      label.addEventListener("click", () => {
        const m = label.dataset.method;
        state.selectedPayMethod = m;
        $$(".pay-method[data-method]").forEach((l) => l.classList.toggle("active", l === label));
        $("#upi-detail-panel").classList.toggle("hidden", m !== "upi");
        $("#card-detail-panel").classList.toggle("hidden", m !== "card");
        $("#netbanking-detail-panel").classList.toggle("hidden", m !== "netbanking");
      });
    });

    $$(".bank-btn").forEach((b) => {
      b.addEventListener("click", () => {
        state.selectedBank = b.dataset.bank;
        $$(".bank-btn").forEach((x) => x.classList.toggle("active", x === b));
      });
    });

    const copyPhoneBtn = $("#copy-phone-btn");
    if (copyPhoneBtn) {
      copyPhoneBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(CFG.displayPhone);
          showToast(`Number ${CFG.displayPhone} copied!`);
        } catch {
          showToast(`GPay Number: ${CFG.displayPhone}`);
        }
      });
    }

    $("#copy-upi-btn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(CFG.upiId);
        showToast("UPI ID copied!");
      } catch {
        showToast(`UPI ID: ${CFG.upiId}`);
      }
    });

    $("#demo-pay-btn").addEventListener("click", () => {
      if (CFG.liveMode === true) return;
      finalizePrepaidOrder(true);
    });
    $("#confirm-paid-btn").addEventListener("click", () => finalizePrepaidOrder(false));
    const trackAfterBtn = $("#track-order-after-btn");
    if (trackAfterBtn) {
      trackAfterBtn.addEventListener("click", () => {
        if (state.lastOrder && state.lastOrder.id) {
          openTrackingModal(state.lastOrder.id);
        } else {
          openOrdersModal();
        }
      });
    }
    $("#view-orders-after-btn").addEventListener("click", openOrdersModal);
    $("#continue-shopping-btn").addEventListener("click", closeAllModals);

    // Post-Order Feedback: Star Rating + Review + Vegetable Wish
    $$("#star-rating .star-btn").forEach((btn) => {
      btn.addEventListener("click", () => setStarRating(btn.dataset.star));
    });

    $("#post-order-feedback-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const review = $("#feedback-review-input").value.trim();
      const wish = $("#feedback-wish-input").value.trim();
      if (!review && !wish) {
        showToast("Please write a review or request a vegetable first.", "error");
        return;
      }

      const o = state.lastOrder;
      const fb = {
        id: `FB-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        orderId: o ? o.id : "GENERAL",
        customerName: o ? o.customerName : (state.currentUser ? state.currentUser.name : "Customer"),
        area: o ? o.area : state.selectedArea,
        rating: state.selectedRating,
        review,
        wish,
        createdAt: new Date().toLocaleString("en-IN")
      };

      state.feedbacks.unshift(fb);
      saveJSON(KEYS.FEEDBACK, state.feedbacks);
      if (isCloudReady()) {
        const res = await window.GWOBackend.saveFeedback(fb);
        handleCloudError(res, "Review saved locally — you can also send it via WhatsApp.");
      }

      $("#feedback-thanks").classList.remove("hidden");
      const waBtn = $("#whatsapp-feedback-btn");
      waBtn.href = buildWhatsAppFeedbackUrl(fb);
      waBtn.classList.remove("hidden");
      $("#submit-feedback-btn").disabled = true;
      $("#submit-feedback-btn").textContent = "Submitted ✓";
      showToast("Thanks for your review & vegetable wish!");
    });

    // Admin Modal (Cloud Email/Password via Firebase Auth OR Local PIN fallback)
    function syncAdminGateUI() {
      const cloudMode = isCloudReady();
      const unlocked = cloudMode ? isCloudAdmin() : state.adminUnlocked;
      state.adminUnlocked = unlocked;

      $("#admin-pin-gate").classList.toggle("hidden", unlocked);
      $("#admin-dashboard").classList.toggle("hidden", !unlocked);
      $("#admin-logout-btn").classList.toggle("hidden", !unlocked);

      const localGate = $("#admin-local-gate");
      const cloudForm = $("#admin-cloud-login-form");
      if (localGate) localGate.classList.toggle("hidden", cloudMode);
      if (cloudForm) {
        cloudForm.classList.toggle("hidden", !cloudMode);
        const emailInp = $("#admin-email-input");
        if (emailInp && !emailInp.value && CFG.firebase && CFG.firebase.adminEmail) {
          emailInp.value = CFG.firebase.adminEmail;
        }
      }
      const gateTitle = $("#admin-gate-title");
      if (gateTitle) {
        gateTitle.textContent = cloudMode ? "Owner Cloud Login" : "Owner Login (Local Mode)";
      }
      $("#admin-pin-error").classList.add("hidden");
      const cloudErr = $("#admin-cloud-error");
      if (cloudErr) cloudErr.classList.add("hidden");
    }

    function openAdminModal() {
      syncAdminGateUI();
      if (state.adminUnlocked) renderAdminDashboard();
      openModal("#admin-modal");
    }

    $("#admin-btn").addEventListener("click", openAdminModal);

    // Owner shortcut 1: tap/click "Grow With Organic" logo 3 times within 2.5s
    let logoTapCount = 0;
    let logoTapTimer = null;
    $("#brand-home").addEventListener("click", () => {
      logoTapCount += 1;
      clearTimeout(logoTapTimer);
      logoTapTimer = setTimeout(() => { logoTapCount = 0; }, 2500);
      if (logoTapCount >= 3) {
        logoTapCount = 0;
        openAdminModal();
      }
    });

    // Owner shortcut 2: Ctrl + Shift + A
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        openAdminModal();
      }
    });

    // Owner shortcut 3: URL parameter ?admin=1 (bookmark for owner's phone/laptop)
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("admin") === "1") {
        $("#admin-btn").classList.remove("hidden");
        setTimeout(openAdminModal, 2400);
      }
    } catch {}

    $("#admin-logout-btn").addEventListener("click", async () => {
      stopRiderGps(false);
      if (isCloudReady()) {
        await window.GWOBackend.adminLogout();
      }
      state.adminUnlocked = false;
      state.adminOrders = [];
      state.adminCloudEmail = "";
      $("#admin-pin-input").value = "";
      if ($("#admin-password-input")) $("#admin-password-input").value = "";
      syncAdminGateUI();
      $("#admin-btn").classList.add("hidden");
      closeAllModals();
      showToast("Admin logged out & hidden.");
    });

    const cloudLoginForm = $("#admin-cloud-login-form");
    if (cloudLoginForm) {
      cloudLoginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = $("#admin-email-input").value.trim();
        const password = $("#admin-password-input").value;
        const err = $("#admin-cloud-error");
        const submitBtn = $("#admin-cloud-submit");

        err.classList.add("hidden");
        submitBtn.disabled = true;
        submitBtn.textContent = "Verifying...";

        const res = await window.GWOBackend.adminLogin(email, password);
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign In Securely";

        if (!res.ok) {
          err.textContent = res.error || "Sign-in failed.";
          err.classList.remove("hidden");
          return;
        }

        state.adminUnlocked = true;
        state.adminCloudEmail = email;
        $("#admin-password-input").value = "";
        $("#admin-btn").classList.remove("hidden");
        syncAdminGateUI();
        renderAdminDashboard();
        showToast("Signed in as verified Owner Admin!");
      });
    }

    $("#admin-pin-submit").addEventListener("click", unlockAdmin);
    $("#admin-pin-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") unlockAdmin();
    });

    $$(".admin-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.adminTab = tab.dataset.adminTab;
        $$(".admin-tab").forEach((t) => t.classList.toggle("active", t === tab));
        $$(".admin-tab-pane").forEach((p) => p.classList.add("hidden"));
        $(`#admin-tab-${state.adminTab}`).classList.remove("hidden");
      });
    });

    $("#admin-search").addEventListener("input", (e) => {
      state.adminSearch = e.target.value;
      renderAdminDashboard();
    });

    $("#admin-modal").addEventListener("click", async (e) => {
      const gpsBtn = e.target.closest("[data-toggle-rider-gps]");
      if (gpsBtn) {
        startRiderGps(gpsBtn.dataset.toggleRiderGps);
        return;
      }
      const toggleOfferBtn = e.target.closest("[data-toggle-offer]");
      if (toggleOfferBtn) {
        const o = state.offers.find((x) => x.id === toggleOfferBtn.dataset.toggleOffer);
        if (o) {
          o.enabled = o.enabled === false ? true : false;
          if (isCloudAdmin()) {
            const res = await window.GWOBackend.saveOffer(o);
            if (handleCloudError(res)) return;
          }
          saveJSON(KEYS.OFFERS, state.offers);
          renderLiveOffers();
          buildHeroCarousel();
          renderAdminDashboard();
          showToast(`Offer "${o.title}": ${o.enabled ? "Published LIVE" : "Hidden"}`);
        }
        return;
      }
      const delOfferBtn = e.target.closest("[data-delete-offer]");
      if (delOfferBtn) {
        const id = delOfferBtn.dataset.deleteOffer;
        const o = state.offers.find((x) => x.id === id);
        if (o && confirm(`Delete offer "${o.title}"?`)) {
          if (isCloudAdmin()) {
            const res = await window.GWOBackend.deleteOffer(id);
            if (handleCloudError(res)) return;
          }
          state.offers = state.offers.filter((x) => x.id !== id);
          saveJSON(KEYS.OFFERS, state.offers);
          renderLiveOffers();
          buildHeroCarousel();
          renderAdminDashboard();
          showToast(`Deleted offer "${o.title}"`);
        }
        return;
      }
      const stockBtn = e.target.closest("[data-toggle-stock]");
      if (stockBtn) {
        const p = getProductById(stockBtn.dataset.toggleStock);
        if (p) {
          const prev = p.inStock;
          p.inStock = !p.inStock;
          if (isCloudAdmin()) {
            const idx = state.catalog.indexOf(p);
            const res = await window.GWOBackend.saveProduct(p, idx >= 0 ? idx : 0);
            if (handleCloudError(res)) { p.inStock = prev; return; }
          }
          saveJSON(KEYS.CATALOG, state.catalog);
          syncUI();
          renderAdminDashboard();
          showToast(`${p.name}: ${p.inStock ? "In Stock" : "Marked Out of Stock"}`);
        }
        return;
      }
      const visBtn = e.target.closest("[data-toggle-visible]");
      if (visBtn) {
        const p = getProductById(visBtn.dataset.toggleVisible);
        if (p) {
          const prev = p.enabled;
          p.enabled = p.enabled === false ? true : false;
          if (isCloudAdmin()) {
            const idx = state.catalog.indexOf(p);
            const res = await window.GWOBackend.saveProduct(p, idx >= 0 ? idx : 0);
            if (handleCloudError(res)) { p.enabled = prev; return; }
          }
          saveJSON(KEYS.CATALOG, state.catalog);
          syncUI();
          renderAdminDashboard();
          showToast(`${p.name}: ${p.enabled ? "Visible in store" : "Hidden from customers"}`);
        }
        return;
      }
      const savePriceBtn = e.target.closest("[data-save-price]");
      if (savePriceBtn) {
        const id = savePriceBtn.dataset.savePrice;
        const p = getProductById(id);
        if (p) {
          const row = savePriceBtn.closest("tr");
          p.variants.forEach((v, idx) => {
            const pInp = row.querySelector(`[data-edit-price="${id}"][data-edit-vidx="${idx}"]`);
            const mInp = row.querySelector(`[data-edit-mrp="${id}"][data-edit-vidx="${idx}"]`);
            if (pInp) v.price = Math.max(1, Number(pInp.value) || 1);
            if (mInp) v.mrp = Math.max(v.price, Number(mInp.value) || v.price);
            if (mInp && Number(mInp.value) < v.price) mInp.value = String(v.price);
          });
          if (isCloudAdmin()) {
            const idx = state.catalog.indexOf(p);
            const res = await window.GWOBackend.saveProduct(p, idx >= 0 ? idx : 0);
            if (handleCloudError(res)) return;
          }
          saveJSON(KEYS.CATALOG, state.catalog);
          syncUI();
          savePriceBtn.textContent = "Saved ✓";
          setTimeout(() => { savePriceBtn.textContent = "Save"; }, 1200);
          showToast(`Saved new prices for ${p.name}!`);
        }
        return;
      }
      const delBtn = e.target.closest("[data-delete-veg]");
      if (delBtn) {
        const id = delBtn.dataset.deleteVeg;
        const p = getProductById(id);
        if (p && confirm(`Remove "${p.name}" from your catalog?`)) {
          if (isCloudAdmin()) {
            const res = await window.GWOBackend.deleteProduct(id);
            if (handleCloudError(res)) return;
          }
          state.catalog = state.catalog.filter((x) => x.id !== id);
          saveJSON(KEYS.CATALOG, state.catalog);
          syncUI();
          renderAdminDashboard();
          showToast(`Removed ${p.name}`);
        }
      }
    });

    $("#admin-modal").addEventListener("change", async (e) => {
      const photoInp = e.target.closest("[data-upload-photo]");
      if (photoInp && photoInp.files && photoInp.files[0]) {
        const file = photoInp.files[0];
        if (file.size > 5 * 1024 * 1024) {
          showToast("Please pick a photo smaller than 5 MB (auto-compressed).", "error");
          photoInp.value = "";
          return;
        }
        const p = getProductById(photoInp.dataset.uploadPhoto);
        if (p) {
          const prevImg = p.image;
          showToast(`Compressing & updating photo for ${p.name}...`);
          const url = await prepareImageForSave(file, "products", `${p.id}-${Date.now()}`);
          if (!url) {
            showToast("Could not read image file.", "error");
            return;
          }
          p.image = url;
          if (isCloudAdmin()) {
            const idx = state.catalog.indexOf(p);
            const res = await window.GWOBackend.saveProduct(p, idx >= 0 ? idx : 0);
            if (handleCloudError(res)) { p.image = prevImg; return; }
          }
          saveJSON(KEYS.CATALOG, state.catalog);
          syncUI();
          renderAdminDashboard();
          showToast(`Updated photo for ${p.name}!`);
        }
        return;
      }
      const priceInp = e.target.closest("[data-edit-price]");
      if (priceInp) {
        const p = getProductById(priceInp.dataset.editPrice);
        const idx = Number(priceInp.dataset.editVidx) || 0;
        if (p && p.variants[idx]) {
          p.variants[idx].price = Math.max(1, Number(priceInp.value) || 1);
          if (p.variants[idx].mrp < p.variants[idx].price) {
            p.variants[idx].mrp = p.variants[idx].price;
          }
          if (isCloudAdmin()) {
            const pIdx = state.catalog.indexOf(p);
            const res = await window.GWOBackend.saveProduct(p, pIdx >= 0 ? pIdx : 0);
            if (handleCloudError(res)) return;
          }
          saveJSON(KEYS.CATALOG, state.catalog);
          syncUI();
          showToast(`Updated ${p.name} (${p.variants[idx].label}) price to ${formatMoney(p.variants[idx].price)}`);
        }
      }
      const mrpInp = e.target.closest("[data-edit-mrp]");
      if (mrpInp) {
        const p = getProductById(mrpInp.dataset.editMrp);
        const idx = Number(mrpInp.dataset.editVidx) || 0;
        if (p && p.variants[idx]) {
          p.variants[idx].mrp = Math.max(p.variants[idx].price, Number(mrpInp.value) || p.variants[idx].price);
          if (isCloudAdmin()) {
            const pIdx = state.catalog.indexOf(p);
            const res = await window.GWOBackend.saveProduct(p, pIdx >= 0 ? pIdx : 0);
            if (handleCloudError(res)) return;
          }
          saveJSON(KEYS.CATALOG, state.catalog);
          syncUI();
          showToast(`Updated ${p.name} (${p.variants[idx].label}) MRP to ${formatMoney(p.variants[idx].mrp)}`);
        }
      }
      const stSel = e.target.closest("[data-order-status]");
      if (stSel) {
        const list = getAdminOrdersList();
        const o = list.find((x) => x.id === stSel.dataset.orderStatus);
        if (o) {
          const prevStatus = o.status;
          o.status = stSel.value;
          if (isCloudAdmin()) {
            const res = await window.GWOBackend.updateOrderStatus(o.id, o.status);
            if (handleCloudError(res)) {
              o.status = prevStatus;
              stSel.value = prevStatus;
              return;
            }
          } else {
            saveJSON(KEYS.ORDERS, state.orders);
          }
          if (o.status === "Out for Delivery") {
            showToast(`${o.id} dispatched! Tap "Send Location on WhatsApp" to notify customer.`);
          } else {
            showToast(`${o.id} updated to ${o.status}`);
          }
          if (state.adminUnlocked) renderAdminDashboard();
        }
      }
    });

    $("#admin-add-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.adminUnlocked) {
        showToast("Owner Admin login required to add items.", "error");
        return;
      }

      const name = $("#new-veg-name").value.trim();
      const price = Math.max(1, Number($("#new-veg-price").value) || 1);
      const mrp = Math.max(price, Number($("#new-veg-mrp").value) || price);
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString().slice(-3);

      // Optional owner-uploaded photo (auto-compressed & uploaded to Storage if enabled)
      let imageData = "";
      const fileInput = $("#new-veg-image");
      const file = fileInput && fileInput.files && fileInput.files[0];
      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          showToast("Please pick an image smaller than 5 MB (auto-compressed).", "error");
          return;
        }
        imageData = await prepareImageForSave(file, "products", `${id}-${Date.now()}`);
      }

      const newVeg = {
        id,
        name,
        localName: $("#new-veg-local").value.trim(),
        category: $("#new-veg-category").value,
        emoji: $("#new-veg-emoji").value.trim() || "🥬",
        ...(imageData ? { image: imageData } : {}),
        accent: "#E8F5E9",
        badge: "New Arrival",
        farmOrigin: $("#new-veg-origin").value.trim() || "522329 Local Organic Farm",
        shelfLife: "3–5 days",
        description: $("#new-veg-desc").value.trim() || "Fresh chemical-free organic vegetable.",
        highlights: ["Organic", "Zero Pesticides", "Fresh Pick"],
        inStock: true,
        enabled: true,
        variants: [{ label: $("#new-veg-unit").value.trim() || "500 g", price, mrp }]
      };

      if (isCloudAdmin()) {
        const res = await window.GWOBackend.saveProduct(newVeg, -Date.now());
        if (handleCloudError(res, "Failed to add vegetable to cloud.")) return;
      }

      state.catalog.unshift(newVeg);
      saveJSON(KEYS.CATALOG, state.catalog);
      e.target.reset();
      $("#new-veg-emoji").value = "🥦";
      syncUI();
      renderAdminDashboard();
      showToast(`Added ${name} to Grow With Organic!`);
    });

    const exportOrdersBtn = $("#export-orders-excel-btn");
    if (exportOrdersBtn) exportOrdersBtn.addEventListener("click", exportOrdersToExcel);

    const syncCatalogCloudBtn = $("#sync-catalog-cloud-btn");
    if (syncCatalogCloudBtn) {
      syncCatalogCloudBtn.addEventListener("click", async () => {
        if (!isCloudAdmin()) {
          showToast("Sign in as Owner Admin in Cloud Mode first.", "error");
          return;
        }
        if (!confirm(`Upload all ${state.catalog.length} vegetables to Firebase Firestore?`)) return;
        syncCatalogCloudBtn.disabled = true;
        syncCatalogCloudBtn.textContent = "Uploading...";
        const res = await window.GWOBackend.syncCatalogBulk(state.catalog);
        syncCatalogCloudBtn.disabled = false;
        syncCatalogCloudBtn.textContent = "☁ Push All to Cloud";
        if (!handleCloudError(res, "Bulk upload failed.")) {
          showToast(`Synced ${res.count} vegetables to Firebase Cloud!`);
        }
      });
    }

    const clearOrdersBtn = $("#clear-orders-btn");
    if (clearOrdersBtn) {
      clearOrdersBtn.addEventListener("click", async () => {
        const list = getAdminOrdersList();
        if (list.length === 0) return;
        if (confirm("Delete all saved orders from this device (and Firebase cloud if connected)?")) {
          const oldIds = list.map((o) => o.id);
          if (isCloudAdmin()) {
            const res = await window.GWOBackend.clearAllOrders(oldIds);
            if (handleCloudError(res, "Failed to clear cloud orders.")) return;
            state.adminOrders = [];
          } else {
            state.orders = [];
            state.guestOrderIds = [];
            saveJSON(KEYS.ORDERS, state.orders);
            saveJSON(KEYS.GUEST_ORDER_IDS, state.guestOrderIds);
          }
          syncUI();
          renderAdminDashboard();
          showToast("Orders cleared.");
        }
      });
    }

    $("#export-catalog-btn").addEventListener("click", exportCatalogFile);
    $("#reset-catalog-btn").addEventListener("click", () => {
      if (confirm("Reset catalog back to the original starter vegetables.js list?")) {
        localStorage.removeItem(KEYS.CATALOG);
        state.catalog = loadCatalog();
        syncUI();
        renderAdminDashboard();
        showToast("Catalog reset to default");
      }
    });

    // Change Admin PIN inside Store Info tab
    $("#admin-change-pin-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const err = $("#admin-pin-change-error");
      const oldPin = $("#admin-old-pin").value.trim();
      const newPin = $("#admin-new-pin").value.trim();
      const confirmPin = $("#admin-confirm-pin").value.trim();

      if (oldPin !== getAdminPin()) {
        err.textContent = "Current Admin PIN is incorrect.";
        err.classList.remove("hidden");
        return;
      }
      if (newPin.length < 4) {
        err.textContent = "New PIN must be at least 4 characters.";
        err.classList.remove("hidden");
        return;
      }
      if (newPin !== confirmPin) {
        err.textContent = "New PIN and confirm PIN do not match.";
        err.classList.remove("hidden");
        return;
      }

      localStorage.setItem(KEYS.ADMIN_PIN, newPin);
      e.target.reset();
      err.classList.add("hidden");
      renderAdminDashboard();
      showToast("Admin PIN updated! Use your new PIN next time.");
    });

    // Escape closes drawer/modals
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeCart();
        closeAllModals();
      }
    });
  }

  function applyCoupon(code) {
    if (!code) return;
    const summary = calculateCart();
    const c = (CFG.coupons || []).find((x) => x.code.toUpperCase() === code.toUpperCase());
    if (!c) {
      showToast("Invalid coupon code", "error");
      return;
    }
    if (isCouponFirstOrderOnly(c) && hasUsedFirstOrder(getActiveCustomerPhone())) {
      showToast(`${c.code} is only valid on your first order.`, "error");
      return;
    }
    if (summary.itemTotal < c.minOrder) {
      showToast(`Add ${formatMoney(c.minOrder - summary.itemTotal)} more to use ${c.code}`, "error");
      return;
    }
    state.appliedCouponCode = c.code;
    localStorage.setItem(KEYS.COUPON, c.code);
    $("#coupon-input").value = c.code;
    renderCartUI();
    showToast(`Coupon ${c.code} applied!`);
  }

  function unlockAdmin() {
    if (isCloudReady()) {
      showToast("Please sign in with your Owner Email & Password.", "error");
      return;
    }
    const val = $("#admin-pin-input").value.trim();
    if (val === getAdminPin()) {
      state.adminUnlocked = true;
      $("#admin-pin-gate").classList.add("hidden");
      $("#admin-dashboard").classList.remove("hidden");
      $("#admin-logout-btn").classList.remove("hidden");
      $("#admin-btn").classList.remove("hidden");
      $("#admin-pin-error").classList.add("hidden");
      renderAdminDashboard();
    } else {
      $("#admin-pin-error").classList.remove("hidden");
    }
  }

  // ---------- MYNTRA-STYLE OPENING SPLASH ----------
  function initSplashScreen() {
    const splash = $("#gwo-splash");
    if (!splash) return;
    let dismissed = false;
    const closeSplash = () => {
      if (dismissed) return;
      dismissed = true;
      splash.classList.add("splash-exit");
      setTimeout(() => splash.remove(), 620);
    };
    // Tap anywhere to skip instantly
    splash.addEventListener("click", closeSplash);
    // Natural auto-reveal into Grow With Organic after ~2.35s
    setTimeout(closeSplash, 2350);
  }

  // ---------- PWA INSTALL & SERVICE WORKER (REAL APP EXPERIENCE ON WEB) ----------
  function initPwaSupport() {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }

    let deferredPrompt = null;
    const installBtn = $("#install-app-btn");

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (installBtn) installBtn.classList.remove("hidden");
    });

    if (installBtn) {
      installBtn.addEventListener("click", async () => {
        if (!deferredPrompt) {
          showToast("On Chrome: tap ⋮ menu → Install app. On iPhone: Share → Add to Home Screen.");
          return;
        }
        deferredPrompt.prompt();
        const result = await deferredPrompt.userChoice;
        if (result && result.outcome === "accepted") {
          showToast("Grow With Organic installed! Check your Home Screen.");
        }
        deferredPrompt = null;
      });
    }

    window.addEventListener("appinstalled", () => {
      if (installBtn) installBtn.classList.add("hidden");
      showToast("Installed as an app! 🌿");
    });
  }

  function initFirebaseCloud() {
    if (!window.GWOBackend) return;
    window.GWOBackend.init({
      onCatalog: (items) => {
        if (Array.isArray(items) && items.length > 0) {
          state.catalog = items;
          saveJSON(KEYS.CATALOG, items);
          syncUI();
          if (state.adminUnlocked) renderAdminDashboard();
        }
      },
      onOffers: (items) => {
        if (Array.isArray(items) && items.length > 0) {
          state.offers = items;
          saveJSON(KEYS.OFFERS, items);
          renderLiveOffers();
          buildHeroCarousel();
          if (state.adminUnlocked) renderAdminDashboard();
        }
      },
      onCustomerOrders: (orders) => {
        // Strictly this customer/device's own orders — NEVER other customers' orders!
        if (Array.isArray(orders) && orders.length > 0) {
          state.orders = orders;
          saveJSON(KEYS.ORDERS, orders);
          renderCartUI();
          const profileOrdersView = $("#profile-view-orders");
          if (profileOrdersView && !profileOrdersView.classList.contains("hidden")) {
            $("#profile-orders-list").innerHTML = renderCustomerOrdersHTML(getCustomerOwnOrders());
          }
          const ordersModal = $("#orders-modal");
          if (ordersModal && !ordersModal.classList.contains("hidden")) {
            $("#orders-modal-body").innerHTML = renderCustomerOrdersHTML(getCustomerOwnOrders());
          }
        }
      },
      onAdminOrders: (orders) => {
        if (Array.isArray(orders)) {
          state.adminOrders = orders;
          if (state.adminUnlocked) renderAdminDashboard();
        }
      },
      onFeedback: (items) => {
        if (Array.isArray(items)) {
          state.feedbacks = items;
          saveJSON(KEYS.FEEDBACK, items);
          if (state.adminUnlocked) renderAdminDashboard();
        }
      },
      onAdminState: (isOwner, email) => {
        state.adminCloudEmail = email || "";
        if (isOwner) {
          state.adminUnlocked = true;
          $("#admin-btn").classList.remove("hidden");
        } else if (isCloudReady()) {
          state.adminUnlocked = false;
          state.adminOrders = [];
        }
        const adminModal = $("#admin-modal");
        if (adminModal && !adminModal.classList.contains("hidden")) {
          const cloudMode = isCloudReady();
          $("#admin-pin-gate").classList.toggle("hidden", state.adminUnlocked);
          $("#admin-dashboard").classList.toggle("hidden", !state.adminUnlocked);
          $("#admin-logout-btn").classList.toggle("hidden", !state.adminUnlocked);
          if ($("#admin-local-gate")) $("#admin-local-gate").classList.toggle("hidden", cloudMode);
          if ($("#admin-cloud-login-form")) $("#admin-cloud-login-form").classList.toggle("hidden", !cloudMode);
          if (state.adminUnlocked) renderAdminDashboard();
        }
      }
    });
  }

  // ---------- INIT ----------
  function init() {
    initSplashScreen();
    initPwaSupport();
    applyBrandConfig();
    bindEvents();
    syncUI();
    initFirebaseCloud();

    // Auto-open Blinkit-style Live Order Tracking when opened via WhatsApp ?track=GWO-... link
    try {
      const params = new URLSearchParams(window.location.search);
      const trackId = params.get("track");
      if (trackId) {
        setTimeout(() => openTrackingModal(trackId), 650);
      }
    } catch {}
  }

  init();
})();
