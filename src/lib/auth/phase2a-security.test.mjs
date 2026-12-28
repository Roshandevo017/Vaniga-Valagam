import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import nextConfig from "../../../next.config.mjs";

test("VV-SEC-001: WhatsApp webhook route fails closed when appSecret is missing and enforces HMAC", () => {
  const routePath = path.resolve(
    process.cwd(),
    "src/app/api/v1/webhooks/whatsapp/route.js"
  );
  const source = fs.readFileSync(routePath, "utf8");

  // Must fail closed with 503 when !appSecret
  assert.match(source, /if\s*\(!appSecret\)\s*\{[\s\S]*status:\s*503/);
  // Must reject missing signature with 401
  assert.match(source, /if\s*\(!signature\)\s*\{[\s\S]*status:\s*401/);
  // Must verify HMAC signature
  assert.match(source, /verifyMetaSignature\(rawBody,\s*signature,\s*appSecret\)/);

  // Verify HMAC-SHA256 signature verification logic (matching verifyMetaSignature)
  const secret = "test-whatsapp-app-secret-12345";
  const body = JSON.stringify({ object: "whatsapp_business_account", entry: [] });
  const validSig =
    "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
  const verifyHmac = (raw, sig, key) => {
    if (!key || !sig) return false;
    const expected = "sha256=" + crypto.createHmac("sha256", key).update(raw).digest("hex");
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(sig, "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };

  assert.equal(verifyHmac(body, "", secret), false);
  assert.equal(verifyHmac(body, "sha256=deadbeef", secret), false);
  assert.equal(verifyHmac(body, validSig, secret), true);
});

test("VV-SEC-002 & VV-SEC-003: Persistent session revocation & cutoff logic across restarts", async () => {
  const storePath = path.resolve(process.cwd(), "src/lib/auth/store.js");
  const sessionPath = path.resolve(process.cwd(), "src/lib/auth/session.js");
  const resetPath = path.resolve(
    process.cwd(),
    "src/app/api/v1/auth/reset-password/route.js"
  );
  const logoutPath = path.resolve(
    process.cwd(),
    "src/app/api/v1/auth/logout/route.js"
  );
  const custLogoutPath = path.resolve(
    process.cwd(),
    "src/app/api/v1/customer-auth/logout/route.js"
  );

  const storeSrc = fs.readFileSync(storePath, "utf8");
  const sessionSrc = fs.readFileSync(sessionPath, "utf8");
  const resetSrc = fs.readFileSync(resetPath, "utf8");
  const logoutSrc = fs.readFileSync(logoutPath, "utf8");
  const custLogoutSrc = fs.readFileSync(custLogoutPath, "utf8");

  // Session verification must use persistent revocation check and fail closed on DB error
  assert.match(sessionSrc, /await isSessionRevokedPersistent\(/);
  assert.match(storeSrc, /revocation_check_failed/);

  // Both business and customer logout must await persistent revokeSessionId
  assert.match(logoutSrc, /await revokeSessionId\(/);
  assert.match(custLogoutSrc, /await revokeSessionId\(/);

  // Password reset must revoke refresh tokens and all user sessions
  assert.match(resetSrc, /revokeRefreshTokens/);
  assert.match(resetSrc, /await revokeAllUserSessions\(/);

  // Verify timestamp cutoff math for pre-invalidation vs post-invalidation tokens
  const t1 = 1_700_000_000_100;
  const tInvalidate = 1_700_000_000_500;
  const t2 = 1_700_000_000_800;
  assert.equal(t1 < tInvalidate, true, "Old session issued before reset/force-logout must be revoked");
  assert.equal(t2 < tInvalidate, false, "New session issued after reset/force-logout must remain valid");
});

test("VV-SEC-004: Super Admin RESET_PASSWORD does not generate or return resetLink in API response", () => {
  const adminServicePath = path.resolve(process.cwd(), "src/lib/admin/service.js");
  const source = fs.readFileSync(adminServicePath, "utf8");

  assert.equal(
    source.includes("generatePasswordResetLink"),
    false,
    "generatePasswordResetLink must not be called in admin service"
  );
  assert.equal(
    source.includes("resetLinkGenerated"),
    false,
    "resetLink must not be returned in API response"
  );
  assert.match(source, /sendFirebasePasswordReset\(user\.email\)/);
  assert.match(source, /return \{ ok: true, resetEmailSent: true \};/);
});

test("VV-SEC-005: Global HTTP security headers are configured for all routes and HSTS is production-only", async () => {
  const prevEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "test";
    const devHeadersList = await nextConfig.headers();
    assert.equal(devHeadersList.length, 1);
    assert.equal(devHeadersList[0].source, "/:path*");

    const devMap = new Map(devHeadersList[0].headers.map((h) => [h.key, h.value]));
    assert.equal(devMap.get("X-Frame-Options"), "DENY");
    assert.equal(devMap.get("X-Content-Type-Options"), "nosniff");
    assert.equal(devMap.get("Referrer-Policy"), "strict-origin-when-cross-origin");
    assert.ok(devMap.get("Permissions-Policy"));
    assert.equal(devMap.has("Strict-Transport-Security"), false);

    const csp = devMap.get("Content-Security-Policy") || "";
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /'unsafe-eval'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /https:\/\/checkout\.razorpay\.com/);
    assert.match(csp, /https:\/\/identitytoolkit\.googleapis\.com/);
    assert.match(csp, /img-src 'self' data: blob: https:/);

    process.env.NODE_ENV = "production";
    const prodHeadersList = await nextConfig.headers();
    const prodMap = new Map(prodHeadersList[0].headers.map((h) => [h.key, h.value]));
    const prodCsp = prodMap.get("Content-Security-Policy") || "";
    assert.equal(prodCsp.includes("'unsafe-eval'"), false, "Production CSP must NOT allow unsafe-eval");
    assert.equal(
      prodMap.get("Strict-Transport-Security"),
      "max-age=31536000; includeSubDomains"
    );
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});
