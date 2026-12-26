/**
 * =====================================================================
 *  GROW WITH ORGANIC — DIRECT WHATSAPP OTP WORKER (FREE CLOUDFLARE WORKER)
 * =====================================================================
 *  Sends a real 6-digit verification code DIRECTLY to the customer's
 *  own WhatsApp number using Meta's official WhatsApp Cloud API
 *  (1,000 free conversations/month, zero secrets in frontend!).
 *
 *  Deploy in ~5 minutes (free Cloudflare account):
 *   1. Go to dash.cloudflare.com -> Workers & Pages -> Create Worker
 *   2. Paste this file and click Deploy
 *   3. Settings -> Variables & Secrets -> Add these encrypted secrets:
 *        WHATSAPP_TOKEN     = Meta permanent/system user access token
 *        WHATSAPP_PHONE_ID  = Meta WhatsApp Phone Number ID
 *        OTP_SECRET         = Any random 32+ character secret string
 *        ALLOWED_ORIGIN     = Your site URL (e.g. https://yourstore.netlify.app)
 *        OTP_TEMPLATE_NAME  = Optional (default: "auth_otp", language "en")
 *   4. Paste the Worker URL into config.js -> whatsappOtp.endpoint
 *      and set whatsappOtp.enabled = true
 *
 *  Endpoints:
 *   POST /   { action: "send",   phone: "919876543210", storeName: "Grow With Organic" }
 *            -> { ok: true, token: "...", expiresIn: 300 }
 *   POST /   { action: "verify", phone: "919876543210", code: "123456", token: "..." }
 *            -> { ok: true, verified: true }
 */

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes

function corsHeaders(env, origin) {
  const allowed = env.ALLOWED_ORIGIN || "*";
  const allowOrigin = allowed === "*" ? (origin || "*") : allowed;
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json"
  };
}

function jsonResponse(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers });
}

function generateOtp6() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

async function hmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function normalizeIndiaPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return "";
}

async function sendMetaWhatsAppOtp(env, toPhone, otp, storeName) {
  const url = `https://graph.facebook.com/v20.0/${env.WHATSAPP_PHONE_ID}/messages`;
  const templateName = env.OTP_TEMPLATE_NAME || "";

  // Prefer approved Meta Authentication template in production; falls back to text message for test numbers
  const payload = templateName
    ? {
        messaging_product: "whatsapp",
        to: toPhone,
        type: "template",
        template: {
          name: templateName,
          language: { code: env.OTP_TEMPLATE_LANG || "en" },
          components: [
            { type: "body", parameters: [{ type: "text", text: otp }] },
            { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: otp }] }
          ]
        }
      }
    : {
        messaging_product: "whatsapp",
        to: toPhone,
        type: "text",
        text: {
          body: `${storeName}: Your password reset verification code is ${otp}. Valid for 5 minutes. Do not share this code with anyone.`
        }
      };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Meta API error (${res.status}): ${errText.slice(0, 200)}`);
  }
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(env, request.headers.get("Origin"));

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "POST") {
      return jsonResponse({ ok: false, error: "Method not allowed" }, 405, headers);
    }
    if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_ID || !env.OTP_SECRET) {
      return jsonResponse(
        { ok: false, error: "Worker secrets WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, and OTP_SECRET are not configured." },
        500,
        headers
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400, headers);
    }

    const action = String(body.action || "").toLowerCase();
    const toPhone = normalizeIndiaPhone(body.phone);
    if (!toPhone) {
      return jsonResponse({ ok: false, error: "Enter a valid 10-digit Indian mobile number." }, 400, headers);
    }

    if (action === "send") {
      try {
        const otp = generateOtp6();
        const expiresAt = Date.now() + OTP_TTL_MS;
        const storeName = String(body.storeName || "Grow With Organic").slice(0, 50);
        await sendMetaWhatsAppOtp(env, toPhone, otp, storeName);
        const signature = await hmacSha256Hex(env.OTP_SECRET, `${toPhone}:${otp}:${expiresAt}`);
        return jsonResponse(
          { ok: true, token: `${expiresAt}.${signature}`, expiresIn: OTP_TTL_MS / 1000 },
          200,
          headers
        );
      } catch (err) {
        return jsonResponse({ ok: false, error: err.message || "Failed to send WhatsApp OTP." }, 502, headers);
      }
    }

    if (action === "verify") {
      const code = String(body.code || "").replace(/\D/g, "");
      const token = String(body.token || "");
      const parts = token.split(".");
      if (code.length !== 6 || parts.length !== 2) {
        return jsonResponse({ ok: false, error: "Invalid verification code or token." }, 400, headers);
      }
      const expiresAt = Number(parts[0]);
      const expectedSig = parts[1];
      if (!expiresAt || Date.now() > expiresAt) {
        return jsonResponse({ ok: false, error: "Verification code expired. Please request a new code." }, 400, headers);
      }
      const computedSig = await hmacSha256Hex(env.OTP_SECRET, `${toPhone}:${code}:${expiresAt}`);
      if (!timingSafeEqualHex(computedSig, expectedSig)) {
        return jsonResponse({ ok: false, error: "Incorrect verification code. Please check WhatsApp and try again." }, 400, headers);
      }
      return jsonResponse({ ok: true, verified: true }, 200, headers);
    }

    return jsonResponse({ ok: false, error: "Unknown action. Use 'send' or 'verify'." }, 400, headers);
  }
};
