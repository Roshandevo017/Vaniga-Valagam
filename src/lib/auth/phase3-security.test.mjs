import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { checkRateLimit, getClientIp } from "./rateLimit.js";
import {
  isInternalOnlyReferenceSet,
  isInternalOnlySupportAttachment,
} from "../support/attachmentStorage.js";

test("VV-SEC-020: checkout route uses shared hardened rate limiter without custom unbounded Map", () => {
  const checkoutSrc = fs.readFileSync(
    path.resolve(
      process.cwd(),
      "src/app/api/v1/public/shop/[businessSlug]/checkout/route.js"
    ),
    "utf8"
  );

  assert.match(checkoutSrc, /from\s+"@\/lib\/auth\/rateLimit"/);
  assert.match(checkoutSrc, /checkRateLimit\(/);
  assert.match(checkoutSrc, /getClientIp\(/);
  assert.equal(checkoutSrc.includes("checkoutRateBuckets"), false);
  assert.equal(checkoutSrc.includes("new Map("), false);
  assert.equal(checkoutSrc.includes('req.headers.get("x-forwarded-for")'), false);

  // Verify shared rate limiter ignores spoofed X-Forwarded-For when TRUST_PROXY is unset
  const prevTrust = process.env.TRUST_PROXY;
  try {
    delete process.env.TRUST_PROXY;
    const reqA = { headers: new Headers({ "x-forwarded-for": "10.0.0.1" }) };
    const reqB = { headers: new Headers({ "x-forwarded-for": "10.0.0.2" }) };
    assert.equal(getClientIp(reqA), "direct");
    assert.equal(getClientIp(reqB), "direct");

    const key = `pub:checkout:direct:qa-shop-${Date.now()}`;
    for (let i = 0; i < 10; i++) {
      assert.equal(checkRateLimit(key, { maxRequests: 10, windowMs: 60_000 }).allowed, true);
    }
    assert.equal(checkRateLimit(key, { maxRequests: 10, windowMs: 60_000 }).allowed, false);
  } finally {
    if (prevTrust === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrust;
  }
});

test("VV-SEC-021: public media route blocks business admins from reading isInternalNote-only support attachments", async () => {
  const mediaSrc = fs.readFileSync(
    path.resolve(
      process.cwd(),
      "src/app/api/v1/public/shop/media/[businessId]/[fileName]/route.js"
    ),
    "utf8"
  );

  assert.match(mediaSrc, /isInternalOnlySupportAttachment/);
  assert.match(mediaSrc, /if\s*\(isBusinessAdmin\s*&&\s*!isSuperAdmin\)/);

  // Verify isInternalOnlyReferenceSet logic directly
  assert.equal(
    isInternalOnlyReferenceSet({
      supportTickets: [],
      supportTicketMessages: [{ id: "m1", isInternalNote: true }],
    }),
    true
  );
  assert.equal(
    isInternalOnlyReferenceSet({
      supportTickets: [],
      supportTicketMessages: [{ id: "m1", isInternalNote: false }],
    }),
    false
  );
  assert.equal(
    isInternalOnlyReferenceSet({
      supportTickets: [{ id: "t1" }],
      supportTicketMessages: [{ id: "m1", isInternalNote: true }],
    }),
    false
  );
  assert.equal(
    isInternalOnlyReferenceSet({
      supportTickets: [],
      supportTicketMessages: [],
    }),
    false
  );

  const bizId = "11111111-1111-4111-8111-111111111111";
  const fileName = "22222222-2222-4222-8222-222222222222.png";
  const isInternal = await isInternalOnlySupportAttachment(
    bizId,
    fileName,
    async () => ({
      supportTickets: [],
      supportTicketMessages: [{ id: "m1", isInternalNote: true }],
    })
  );
  assert.equal(isInternal, true);
});
