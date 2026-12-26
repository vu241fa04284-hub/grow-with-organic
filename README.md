# 🌿 Grow With Organic — Student-Friendly Online Vegetable App

A modern, **Blinkit-style** organic vegetables booking web app built specifically for **Grow With Organic** — zero paid tools, zero complicated setup! Works right away on your laptop or phone by opening `index.html`.

## ✨ Features Built In
- **Blinkit-style `ADD` → `− 1 +` Stepper** directly on every vegetable card (and synced in header, bottom bar, product modal, and cart drawer).
- **Multiple Pack Sizes** (`250 g`, `500 g`, `1 kg`, etc.) right inside each card.
- **Strictly Prepaid Only (NO Cash on Delivery)**:
  - UPI Instant Pay (GPay / PhonePe / Paytm / BHIM) with **Copy UPI ID**, mobile `upi://pay` deep link, and **UTR reference input**.
  - Demo Prepaid Card & Net Banking UI ready to connect to Razorpay / PhonePe Business later.
  - Cash on Delivery is explicitly shown as **UNAVAILABLE**.
  - Includes a **`⚡ Demo Instant Pay`** button so you can test the whole booking flow as a student!
- **One-Tap WhatsApp Order Summary** sent directly to your WhatsApp number after booking.
- **Coupons, Free Delivery Progress Bar & Bill Breakdown** (`ORGANIC10`, `FIRST50`, `STUDENT25`).
- **Owner Admin Panel (PIN: `1234`)** to:
  - **Hide / remove any vegetables you don't sell** with one click.
  - Add new vegetables, change prices/MRP, and toggle In Stock / Out of Stock.
  - Export your customized `vegetables.js` file permanently!
  - Track customer prepaid orders and update delivery statuses.

---

## 🛠️ How to Edit Your Phone Number, UPI ID & Details (Takes 1 Minute!)
1. Open **`config.js`** in VS Code or Notepad.
2. Change these lines (marked `<<< CHANGE THIS`):
   - `whatsappNumber: "7396413186"` → Your 10-digit WhatsApp number (the app handles the `wa.me` country code automatically).
   - `displayPhone: "7396413186"` → Your phone number for display.
   - `upiId: "growwithorganic@upi"` → Your real UPI ID (so customers pay directly to you!).
   - `serviceAreas: [...]` → Your city/area pincodes.
   - `adminPin: "1234"` → Change to your own secret PIN.
3. Save `config.js` and refresh `index.html`.

---

## 🥬 How to Remove Vegetables You Don't Want to Sell
You have **2 easy ways**:
1. **In the app (easiest):** Click **Admin** (top right) → enter PIN `1234` → click **Shown / Hidden** or **Remove** next to any vegetable → click **Export vegetables.js** and replace the old `vegetables.js` file.
2. **In code:** Open `config.js` and add any vegetable `id` inside `excludedVegetableIds`, for example:
   ```js
   excludedVegetableIds: ["organic-broccoli", "colored-capsicum"],
   ```

---

## 🚀 How to Run
- **Locally:** Just double-click `index.html` to open it in Chrome/Edge!
- **Publish Free Online (for customers on their phones):** Upload this whole folder to **Netlify Drop**, **GitHub Pages**, or **Vercel** (all have generous free tiers for students!).

---

## ☁️ Enable Hardened Firebase Cloud Backend (Free Spark Plan — ~5 Mins)
The app works right away in **Local Mode**, and ships with a production-hardened Firebase backend (`firebase-sync.js` + `firestore.rules`):
1. Create a free project at [console.firebase.google.com](https://console.firebase.google.com) and register a **Web App**.
2. Paste your `firebaseConfig` into `config.js` (`firebase` section) and set `enabled: true`.
3. In Firebase Console → **Authentication** → **Sign-in method**:
   - Enable **Anonymous** (gives each shopper a private order-tracking UID without forcing login).
   - Enable **Email/Password** (for secure Owner Admin login).
4. In **Authentication** → **Users** → **Add user** with your owner email + strong password. Copy its **UID**.
5. In **Firestore Database** → create database → start collection `admins` → add a document with **Document ID = `<your UID>`** and field `role = "owner"`.
6. In **Firestore Database** → **Rules** → paste the contents of `firestore.rules` and click **Publish**.
7. *(Optional)* Enable **Firebase Storage** and set `firebase.useStorage: true` in `config.js` to store product/offer photos in Storage instead of compressed inline data URLs.
8. Open your site with `?admin=1` (or tap the logo 3 times / press `Ctrl+Shift+A`), sign in with your Owner Email & Password, and click **☁ Push All to Cloud** once to upload your starter catalog.

### Security & Reliability Upgrades Built In
- **Private orders**: Shoppers can only read their own orders (`ownerUid == auth.uid`); only the verified Owner Admin can view all orders or change status.
- **No phone number leaks**: `FIRST50` once-per-phone tracking stores only SHA-256 hashes in `usedFirstPhones`.
- **No 1 MB Firestore doc limit**: Each product (`products/{id}`) and offer (`offers/{id}`) is its own document, and uploaded photos are auto-compressed to max 800px JPEG.
- **Server-enforced admin access**: Firestore rules verify `admins/{uid}` instead of relying on a client-side PIN when Cloud Mode is active.
- **Collision-safe order IDs & real errors**: Order IDs use timestamp + crypto random suffix, and failed cloud saves show honest warnings instead of failing silently.
- **Hashed local passwords**: Customer accounts in Local Mode store salted SHA-256 hashes instead of plaintext passwords.

---

## 📲 Enable Automatic Direct WhatsApp OTP (Password Reset — Free Tier)
By default, **Forgot Password** opens WhatsApp strictly to the **customer's own mobile number (`+91 <customerPhone>`)** — never to the store owner's number.

To send the 6-digit verification code **silently in the background directly to the customer's WhatsApp** (no `wa.me` draft, code never shown in browser):
1. Get a free Meta WhatsApp Cloud API token & Phone Number ID at [developers.facebook.com](https://developers.facebook.com) (1,000 free conversations/month).
2. Create a free Cloudflare Worker at [dash.cloudflare.com](https://dash.cloudflare.com), paste `whatsapp-otp-worker.js`, and deploy.
3. Add encrypted Worker secrets: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `OTP_SECRET` (random 32+ chars), and `ALLOWED_ORIGIN` (your website URL).
4. In `config.js`, set `whatsappOtp.endpoint` to your Worker URL and `whatsappOtp.enabled: true`.
