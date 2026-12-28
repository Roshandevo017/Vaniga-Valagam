import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { checkRateLimit, getClientIp } from "./rateLimit.js";
import { isHttpsRequest } from "./session.js";

test("VV-SEC-006: getClientIp ignores spoofed X-Forwarded-For unless TRUST_PROXY=true and buckets stay bounded", () => {
  const prevTrust = process.env.TRUST_PROXY;
  try {
    delete process.env.TRUST_PROXY;
    const reqSpoofed = {
      headers: new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }),
    };
    assert.equal(getClientIp(reqSpoofed), "direct");

    process.env.TRUST_PROXY = "true";
    assert.equal(getClientIp(reqSpoofed), "5.6.7.8");

    const rl1 = checkRateLimit("phase2b:test:rl", { maxRequests: 2, windowMs: 60_000 });
    const rl2 = checkRateLimit("phase2b:test:rl", { maxRequests: 2, windowMs: 60_000 });
    const rl3 = checkRateLimit("phase2b:test:rl", { maxRequests: 2, windowMs: 60_000 });
    assert.equal(rl1.allowed, true);
    assert.equal(rl2.allowed, true);
    assert.equal(rl3.allowed, false);
  } finally {
    if (prevTrust === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrust;
  }
});

test("VV-SEC-008: isHttpsRequest enforces Secure cookies in production regardless of spoofed x-forwarded-proto", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevTrust = process.env.TRUST_PROXY;
  try {
    process.env.NODE_ENV = "production";
    delete process.env.TRUST_PROXY;
    const spoofedReq = {
      headers: new Headers({ "x-forwarded-proto": "http" }),
      nextUrl: { protocol: "http:" },
    };
    assert.equal(isHttpsRequest(spoofedReq), true);

    const mwSrc = fs.readFileSync(path.resolve(process.cwd(), "src/middleware.js"), "utf8");
    assert.match(mwSrc, /TRUST_PROXY/);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevTrust === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrust;
  }
});

test("VV-SEC-009: idToken login path and email resend have rate limiting", () => {
  const loginSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/auth/login/route.js"),
    "utf8"
  );
  const verifySrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/auth/verification/route.js"),
    "utf8"
  );
  assert.match(loginSrc, /auth:login:token:/);
  assert.match(loginSrc, /acct:/);
  assert.match(verifySrc, /auth:verify:email:/);
});

test("VV-SEC-010: updatePlatformUser invalidates authContextCache and revokes sessions on deactivation", () => {
  const adminSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/admin/service.js"),
    "utf8"
  );
  assert.match(adminSrc, /invalidateAuthContextCache\(existing\.authUid\)/);
  assert.match(adminSrc, /if\s*\(!isActive\)\s*\{[\s\S]*revokeAllUserSessions\(/);
});

test("VV-SEC-012: Super Admin impersonation JWT claims are consistent across workspace and switch-branch", () => {
  const wsSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/auth/workspace.js"),
    "utf8"
  );
  const sbSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/auth/switch-branch/route.js"),
    "utf8"
  );
  assert.match(wsSrc, /role:\s*impContext\.user\.role,\s*\r?\n\s*permissions:\s*impContext\.user\.permissions/);
  assert.match(sbSrc, /role:\s*impContext\.user\.role,\s*\r?\n\s*permissions:\s*impContext\.user\.permissions/);
});

test("VV-SEC-013: public enquiries route passes valid (code, message, status) order to apiError", () => {
  const enqSrc = fs.readFileSync(
    path.resolve(
      process.cwd(),
      "src/app/api/v1/public/shop/[businessSlug]/enquiries/route.js"
    ),
    "utf8"
  );
  assert.match(enqSrc, /apiError\("SHOP_NOT_FOUND",\s*"Storefront not found\.",\s*404\)/);
  assert.equal(enqSrc.includes('apiError("Storefront not found.", 404'), false);
});
