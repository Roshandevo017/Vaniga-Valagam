import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import nextConfig from "../../../next.config.mjs";
import { encryptSecret, decryptSecret } from "../messaging/crypto.js";

test("VV-SEC-014: customer registration enforces 8+ char alphanumeric password policy", () => {
  const regSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/customer-auth/register/route.js"),
    "utf8"
  );
  assert.match(regSrc, /password\.length\s*>=\s*8/);
  assert.match(regSrc, /\[A-Za-z\]/);
  assert.match(regSrc, /\\d/);
});

test("VV-SEC-015: messaging crypto does not fall back to AUTH_SESSION_SECRET and fails closed in production", () => {
  const cryptoSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/messaging/crypto.js"),
    "utf8"
  );
  assert.equal(cryptoSrc.includes("getSessionSecret"), false);
  assert.equal(cryptoSrc.includes("process.env.AUTH_SESSION_SECRET"), false);

  const prevEnv = process.env.NODE_ENV;
  const prevKey = process.env.MESSAGING_ENCRYPTION_KEY;
  try {
    process.env.NODE_ENV = "production";
    delete process.env.MESSAGING_ENCRYPTION_KEY;
    assert.throws(() => encryptSecret("secret-val"), /MESSAGING_ENCRYPTION_KEY/);

    process.env.NODE_ENV = "test";
    const enc = encryptSecret("test-secret-123");
    assert.equal(decryptSecret(enc), "test-secret-123");
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevKey === undefined) delete process.env.MESSAGING_ENCRYPTION_KEY;
    else process.env.MESSAGING_ENCRYPTION_KEY = prevKey;
  }
});

test("VV-SEC-016: /api/v1/health does not expose business records or raw errors", () => {
  const healthSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/health/route.js"),
    "utf8"
  );
  assert.equal(healthSrc.includes("business:"), false);
  assert.equal(healthSrc.includes("result.error"), false);
  assert.equal(healthSrc.includes('searchParams.get("slug")'), false);
});

test("VV-SEC-017: local upload storage explicitly reports LOCAL_EPHEMERAL and persistent: false", () => {
  const storageSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/support/attachmentStorage.js"),
    "utf8"
  );
  assert.match(storageSrc, /storageMode:\s*"LOCAL_EPHEMERAL"/);
  assert.match(storageSrc, /persistent:\s*false/);
});

test("VV-SEC-018: next.config.mjs restricts images.remotePatterns without wildcard **", () => {
  const patterns = nextConfig.images?.remotePatterns || [];
  assert.ok(patterns.length > 0);
  assert.equal(
    patterns.some((p) => p.hostname === "**"),
    false,
    "Wildcard hostname ** must not be present"
  );
});

test("VV-SEC-019: only the 4 intended storefront catalog queries use @auth(level: PUBLIC)", () => {
  const gql = fs.readFileSync(
    path.resolve(process.cwd(), "dataconnect/example/queries.gql"),
    "utf8"
  );
  const matches = [...gql.matchAll(/query\s+(\w+)\([^)]*\)\s*@auth\(level:\s*PUBLIC\)/g)].map(
    (m) => m[1]
  );
  assert.deepEqual(matches, [
    "GetBusinessBySlug",
    "GetOnlineShopBySlug",
    "ListPublishedProductsForShop",
    "GetPublishedProductById",
  ]);
});
