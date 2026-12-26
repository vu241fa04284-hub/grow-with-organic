/**
 * =====================================================================
 *  BUSINESS CONFIGURATION FILE  (EASY FOR YOU TO EDIT!)
 * =====================================================================
 *  Change the values below with your own business details.
 *  After saving this file, refresh index.html in your browser!
 *
 *  Look for "<<< CHANGE THIS" comments to quickly spot what to update.
 */

window.BUSINESS_CONFIG = {
  // ---- 1. Brand & Store Details ----
  storeName: "Grow With Organic",           // <<< CHANGE THIS if you want to rename later
  storeTagline: "100% Farm-Fresh Organic Vegetables",
  brandBadge: "FARM-FRESH ORGANIC",
  ownerName: "Meka Rambabu",                // Founder / Owner name

  // ---- 2. Your Contact & WhatsApp Number ----
  // Enter your 10-digit number (the app automatically adds country code inside WhatsApp links).
  whatsappNumber: "7396413186",             // Your WhatsApp number
  displayPhone: "7396413186",               // How phone shows on screen
  supportEmail: "sivakumarmeka7@gmail.com", // Your support email

  // ---- 3. REAL Prepaid Payment (UPI) Details ----
  // liveMode: true  -> REAL business mode (hides Demo Instant Pay & demo card/netbanking!)
  // liveMode: false -> Testing mode (shows demo buttons)
  liveMode: true,
  prepaidOnly: true,
  upiId: "sivakumarmeka7@okaxis",          // Your REAL GPay UPI ID
  upiPayeeName: "Grow With Organic",        // Your business display name
  // Optional: Razorpay / PhonePe Business live gateway needs a backend server for secret keys.
  paymentGatewayMode: "upi_direct",         // "upi_direct" (zero fee, lands straight in your bank) | "gateway"

  // ---- 4. Location & Delivery Promise ----
  defaultCity: "Pittalavanipalem",          // Main delivery area (PIN 522329)
  defaultPincode: "522329",                 // Your delivery pincode
  shopAddress: "Pittalavanipalem Main Center, Andhra Pradesh – 522329",
  // Exact GPS pin: 15°58'48.5"N 80°37'54.9"E
  shopMapUrl: "https://www.google.com/maps?q=15.980139,80.631917",
  serviceAreas: [                           // ONLY 522329 pincode areas
    "522329 - Pittalavanipalem",
    "522329 - Khajipalem",
    "522329 - Manthenavaripalem",
    "522329 - Peddapalle",
    "522329 - Siripudi"
  ],
  deliveryEta: "Delivery in 35 mins",
  harvestNote: "Harvested fresh every morning at 5:00 AM",

  // ---- 5. Pricing, Delivery Fee & Rules ----
  currencySymbol: "₹",
  minOrderAmount: 99,
  deliveryFee: 29,
  freeDeliveryAbove: 299,
  handlingFee: 5,

  // ---- 6. Delivery Time Slots ----
  deliverySlots: [
    { id: "express", label: "Express (35–45 mins)", sub: "Available now", badge: "FAST" },
    { id: "morning", label: "Morning Harvest", sub: "6:30 AM – 9:00 AM", badge: "FRESH" },
    { id: "midday",  label: "Mid-Day Slot", sub: "11:00 AM – 2:00 PM", badge: "" },
    { id: "evening", label: "Evening Slot", sub: "5:00 PM – 8:00 PM", badge: "" }
  ],

  // ---- 7. Promo Coupons (add or remove anytime) ----
  coupons: [
    {
      code: "ORGANIC10",
      type: "percent",
      value: 10,
      maxDiscount: 60,
      minOrder: 199,
      description: "10% off up to ₹60 on orders above ₹199"
    },
    {
      code: "FIRST50",
      type: "flat",
      value: 50,
      maxDiscount: 50,
      minOrder: 249,
      firstOrderOnly: true,
      description: "Flat ₹50 off on your first prepaid order (₹249+)"
    },
    {
      code: "STUDENT25",
      type: "flat",
      value: 25,
      maxDiscount: 25,
      minOrder: 149,
      description: "₹25 special savings on orders above ₹149"
    }
  ],

  // ---- 8. Opening Hero Slideshow Photos (Real Wikimedia Photos — auto-slides every 4s) ----
  heroSlides: [
    {
      image: "https://commons.wikimedia.org/wiki/Special:FilePath/Vegetables.jpg?width=1200",
      badge: "🌿 Farm-Fresh Organic",
      title: "Fresh organic veggies,<br />picked today &amp; delivered fast.",
      subtitle: "Direct from chemical-free farms to homes across <strong>522329 (Pittalavanipalem &amp; nearby)</strong>. Simple <strong>+1 / −1</strong> cart controls and instant prepaid UPI booking."
    },
    {
      image: "https://commons.wikimedia.org/wiki/Special:FilePath/Broccoli.jpg?width=1200",
      badge: "🥦 Superfood Harvest",
      title: "Fresh organic broccoli,<br />crisp &amp; packed with nutrition.",
      subtitle: "Zero pesticides, tight emerald florets — perfect for healthy salads, stir-fries, and family meals in 522329."
    },
    {
      image: "https://commons.wikimedia.org/wiki/Special:FilePath/Carrots.JPG?width=1200",
      badge: "🥕 Naturally Sweet",
      title: "Crunchy organic carrots<br />&amp; daily kitchen staples.",
      subtitle: "Pay once via <strong>real UPI prepaid</strong> (No COD) and get hassle-free doorstep delivery in 522329."
    },
    {
      image: "https://commons.wikimedia.org/wiki/Special:FilePath/Bright_red_tomato_and_cross_section02.jpg?width=1200",
      badge: "🍅 Zero Chemical Promise",
      title: "Juicy vine-ripened produce<br />for healthy family meals.",
      subtitle: "Order in 30 seconds — send your confirmation directly to our WhatsApp <strong>7396413186</strong>."
    }
  ],

  // ---- 9. Starter Live Offers (Owner can publish/hide/delete more inside Admin → 🎁 Offers) ----
  initialOffers: [
    {
      id: "offer-first50",
      badge: "PREPAID WELCOME",
      title: "Flat ₹50 Off Your First Order",
      description: "Valid on prepaid UPI orders of ₹249+ across 522329 areas.",
      couponCode: "FIRST50",
      theme: "green",
      enabled: true,
      image: ""
    },
    {
      id: "offer-organic10",
      badge: "TODAY'S SPECIAL",
      title: "10% Off Daily Organic Basket",
      description: "Save up to ₹60 on orders above ₹199 — tap to apply!",
      couponCode: "ORGANIC10",
      theme: "amber",
      enabled: true,
      image: ""
    }
  ],

  // ---- 10. Hide Specific Vegetables Quickly ----
  // Add any vegetable `id` from vegetables.js here to hide it from customers,
  // e.g. ["broccoli", "zucchini"]. You can also toggle them in the Admin Panel!
  excludedVegetableIds: [],

  // ---- 11. Admin Panel Access ----
  // Default PIN to open "Manage Store" (add/remove/edit vegetables & view orders).
  // Remember: client-side PIN is for simple student prototypes — change it anytime!
  adminPin: "1234",                         // <<< CHANGE THIS to your own secret PIN

  // ---- 12. Hardened Firebase Cloud Backend (FREE Spark Plan!) ----
  // Follow the setup steps in README.md and paste firestore.rules into Firebase Console.
  // While enabled is false, the app runs cleanly in Local Mode (localStorage).
  firebase: {
    enabled: false,                         // <<< Change to true after pasting your keys below
    useStorage: false,                      // Set true if you enable Firebase Storage for photos
    adminEmail: "sivakumarmeka7@gmail.com", // Pre-fills Owner login email (security is server-side in Firebase!)
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_ID.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
  },

  // ---- 13. Direct Automatic WhatsApp OTP Backend (Optional — Meta Cloud API) ----
  // Deploy whatsapp-otp-worker.js on Cloudflare Workers (free tier) to send real
  // 6-digit verification codes DIRECTLY to the customer's WhatsApp in the background
  // (never to the owner's number, and never shown in the browser!).
  // While enabled is false, Forgot Password opens wa.me strictly to the customer's own number.
  whatsappOtp: {
    enabled: false,                         // <<< Set true after deploying whatsapp-otp-worker.js
    endpoint: ""                            // e.g. "https://gwo-otp.<your-subdomain>.workers.dev"
  }
};
