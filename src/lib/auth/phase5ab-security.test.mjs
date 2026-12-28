import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  checkRateLimit,
  getClientIp,
} from "@/lib/auth/rateLimit";
import {
  decryptSecret,
  encryptSecret,
  maskPhoneNumber,
  verifyMetaSignature,
} from "@/lib/messaging/crypto";
import {
  evaluateWhatsAppStatusTransition,
  parseProviderTimestampMs,
  processWhatsAppWebhookPayload,
} from "@/lib/messaging/engine";
import { POST as whatsappWebhookPost } from "@/app/api/v1/webhooks/whatsapp/route";

test("VV-AUD-003 (1-5): WhatsApp webhook signature, fail-closed secret, rate limiting, and TRUST_PROXY IP handling", async () => {
  const routeSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/v1/webhooks/whatsapp/route.js"),
    "utf8"
  );
  assert.match(routeSrc, /checkRateLimit/);
  assert.match(routeSrc, /getClientIp/);
  assert.match(routeSrc, /rateLimitExceededResponse/);
  assert.match(routeSrc, /if\s*\(!appSecret\)\s*\{[\s\S]*status:\s*503/);
  assert.match(routeSrc, /if\s*\(!signature\)\s*\{[\s\S]*status:\s*401/);

  // 1 & 3: Valid vs invalid Meta HMAC-SHA256 signature
  const secret = "meta-webhook-secret-test-123";
  const body = JSON.stringify({ object: "whatsapp_business_account", entry: [] });
  const validSig =
    "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(verifyMetaSignature(body, validSig, secret), true);
  assert.equal(verifyMetaSignature(body, "sha256=invalid", secret), false);
  assert.equal(verifyMetaSignature(body, validSig, ""), false);

  // 5: TRUST_PROXY IP handling
  const prevTrustProxy = process.env.TRUST_PROXY;
  try {
    process.env.TRUST_PROXY = "false";
    const spoofedReq = new Request("https://example.com/api/v1/webhooks/whatsapp", {
      method: "POST",
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
      body,
    });
    assert.equal(getClientIp(spoofedReq), "direct");

    process.env.TRUST_PROXY = "true";
    assert.equal(getClientIp(spoofedReq), "5.6.7.8");

    // 4: Rate-limit enforcement via POST handler (120 req/min/IP -> 121st returns 429 + Retry-After)
    const testIp = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
    const makeReq = () =>
      new Request("https://example.com/api/v1/webhooks/whatsapp", {
        method: "POST",
        headers: {
          "x-forwarded-for": testIp,
          "content-type": "application/json",
        },
        body,
      });

    for (let i = 0; i < 120; i += 1) {
      const rl = checkRateLimit(`webhook:whatsapp:unit:${testIp}`, {
        maxRequests: 120,
        windowMs: 60_000,
      });
      assert.equal(rl.allowed, true);
    }
    const blocked = checkRateLimit(`webhook:whatsapp:unit:${testIp}`, {
      maxRequests: 120,
      windowMs: 60_000,
    });
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);

    // Exhaust the actual route bucket for a distinct IP and verify HTTP 429 + Retry-After
    const routeIp = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
    for (let i = 0; i < 120; i += 1) {
      checkRateLimit(`webhook:whatsapp:${routeIp}`, {
        maxRequests: 120,
        windowMs: 60_000,
      });
    }
    const res429 = await whatsappWebhookPost(
      new Request("https://example.com/api/v1/webhooks/whatsapp", {
        method: "POST",
        headers: { "x-forwarded-for": routeIp },
        body,
      })
    );
    assert.equal(res429.status, 429);
    assert.ok(Number(res429.headers.get("retry-after")) >= 1);
    void makeReq;
  } finally {
    if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrustProxy;
  }
});

test("VV-AUD-003 (6-9): Delivery status ordering, duplicate suppression, FAILED handling, and timestamps", () => {
  // 7: SENT -> DELIVERED -> READ progression
  assert.equal(
    evaluateWhatsAppStatusTransition({
      currentStatus: "SENT",
      currentProviderTimestampMs: 1700000000000,
      nextStatus: "DELIVERED",
      nextProviderTimestampMs: 1700000005000,
    }).apply,
    true
  );
  assert.equal(
    evaluateWhatsAppStatusTransition({
      currentStatus: "DELIVERED",
      currentProviderTimestampMs: 1700000005000,
      nextStatus: "READ",
      nextProviderTimestampMs: 1700000010000,
    }).apply,
    true
  );

  // 6: Duplicate webhook delivery
  const dup = evaluateWhatsAppStatusTransition({
    currentStatus: "DELIVERED",
    currentProviderTimestampMs: 1700000005000,
    nextStatus: "DELIVERED",
    nextProviderTimestampMs: 1700000005000,
  });
  assert.equal(dup.apply, false);
  assert.equal(dup.reason, "DUPLICATE_STATUS");

  // 8: Out-of-order rejection (state rank & stale timestamp)
  assert.equal(
    evaluateWhatsAppStatusTransition({
      currentStatus: "READ",
      currentProviderTimestampMs: 1700000010000,
      nextStatus: "DELIVERED",
      nextProviderTimestampMs: 1700000011000,
    }).apply,
    false
  );
  assert.equal(
    evaluateWhatsAppStatusTransition({
      currentStatus: "SENT",
      currentProviderTimestampMs: 1700000020000,
      nextStatus: "DELIVERED",
      nextProviderTimestampMs: 1700000010000,
    }).reason,
    "STALE_TIMESTAMP"
  );

  // Unknown status and missing timestamp handling
  assert.equal(
    evaluateWhatsAppStatusTransition({
      currentStatus: "SENT",
      nextStatus: "UNKNOWN_XYZ",
    }).apply,
    false
  );
  assert.equal(parseProviderTimestampMs("1700000000"), 1700000000000);
  assert.equal(parseProviderTimestampMs(null), null);

  // 9: FAILED status handling
  assert.equal(
    evaluateWhatsAppStatusTransition({
      currentStatus: "SENT",
      currentProviderTimestampMs: 1700000000000,
      nextStatus: "FAILED",
      nextProviderTimestampMs: 1700000002000,
    }).apply,
    true
  );
  assert.equal(
    evaluateWhatsAppStatusTransition({
      currentStatus: "DELIVERED",
      currentProviderTimestampMs: 1700000005000,
      nextStatus: "FAILED",
      nextProviderTimestampMs: 1700000006000,
    }).reason,
    "CANNOT_DOWNGRADE_SUCCESS"
  );
  assert.equal(
    evaluateWhatsAppStatusTransition({
      currentStatus: "FAILED",
      currentProviderTimestampMs: 1700000002000,
      nextStatus: "SENT",
      nextProviderTimestampMs: 1700000003000,
    }).apply,
    false
  );
});

test("VV-AUD-003 (10): Concurrent webhook processing serializes updates per providerMessageId", async () => {
  const state = {
    id: "11111111-1111-4111-8111-111111111111",
    result: "SENT",
    summary: "Initial SENT",
    metadataJson: JSON.stringify({
      eventKey: "ORDER_CONFIRMED",
      providerMessageId: "wamid.concurrent.1",
      status: "SENT",
      lastProviderTimestampMs: 1700000000000,
    }),
  };

  const mockGraphql = async (query, vars) => {
    if (query.includes("FindDispatchForWebhook")) {
      await new Promise((r) => setTimeout(r, 10));
      return { platformAuditLogs: [{ ...state }] };
    }
    if (query.includes("UpdateMsgDispatch")) {
      state.result = vars.result;
      state.summary = vars.summary;
      state.metadataJson = vars.metadataJson;
      return { platformAuditLog_update: { id: state.id } };
    }
    return {};
  };

  const makePayload = (status, ts) => ({
    entry: [
      {
        changes: [
          {
            value: {
              statuses: [{ id: "wamid.concurrent.1", status, timestamp: String(ts) }],
            },
          },
        ],
      },
    ],
  });

  // Fire READ, DELIVERED, and stale SENT concurrently
  const [r1, r2, r3] = await Promise.all([
    processWhatsAppWebhookPayload(makePayload("read", 1700000010), {
      graphqlExec: mockGraphql,
    }),
    processWhatsAppWebhookPayload(makePayload("delivered", 1700000005), {
      graphqlExec: mockGraphql,
    }),
    processWhatsAppWebhookPayload(makePayload("sent", 1699999999), {
      graphqlExec: mockGraphql,
    }),
  ]);

  assert.equal(state.result, "READ");
  assert.equal(r1.statusUpdates + r2.statusUpdates + r3.statusUpdates, 1);
  assert.equal(r1.skippedOutOfOrder + r2.skippedOutOfOrder + r3.skippedOutOfOrder, 2);
});

test("VV-AUD-004 (11-15): No plaintext message body/phone/variables in audit metadata & AES-256-GCM regression", () => {
  const engineSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/messaging/engine.js"),
    "utf8"
  );

  // 11 & 12: Plaintext renderedBody, recipientPhone, variables must not be persisted in PlatformAuditLog
  const persistBlockMatch = engineSrc.match(
    /bodyLength:\s*renderedBody\.length[\s\S]*?sentAt:[\s\S]*?\n\s*\},\n\s*\}\);/
  );
  assert.ok(persistBlockMatch, "Expected final persistDispatchRecord metadata block");
  assert.doesNotMatch(persistBlockMatch[0], /\brenderedBody:/);
  assert.doesNotMatch(engineSrc, /recipientPhone:\s*normalizedPhone,\s*\n\s*recipientMasked/);
  assert.doesNotMatch(engineSrc, /variables:\s*mergedVars/);
  assert.match(engineSrc, /bodyRedacted:\s*true/);
  assert.match(engineSrc, /encryptedRetryPayload/);
  assert.match(engineSrc, /renderedBody:\s*""/);

  // Phone masking check
  assert.equal(maskPhoneNumber("+919876543210"), "+919••••210");

  // 13 & 14: AES-256-GCM encryption/decryption & malformed ciphertext handling
  const prevKey = process.env.MESSAGING_ENCRYPTION_KEY;
  const prevEnv = process.env.NODE_ENV;
  try {
    process.env.MESSAGING_ENCRYPTION_KEY = "unit-test-messaging-key-32-bytes!!";
    const retryJson = JSON.stringify({
      recipientPhone: "+919876543210",
      renderedBody: "Your OTP is 482910",
      documentUrl: "https://example.com/invoice.pdf",
      documentFilename: "invoice.pdf",
    });
    const cipher = encryptSecret(retryJson);
    assert.ok(cipher.startsWith("enc:v1:"));
    assert.equal(cipher.includes("482910"), false);
    assert.equal(cipher.includes("+919876543210"), false);

    // Verify 12-byte IV format (enc:v1:<ivB64>:<tagB64>:<encB64>)
    const parts = cipher.slice("enc:v1:".length).split(":");
    assert.equal(parts.length, 3);
    assert.equal(Buffer.from(parts[0], "base64").length, 12);
    assert.equal(Buffer.from(parts[1], "base64").length, 16);

    // 15: Retry payload round-trip decryption
    const decrypted = JSON.parse(decryptSecret(cipher));
    assert.equal(decrypted.renderedBody, "Your OTP is 482910");
    assert.equal(decrypted.recipientPhone, "+919876543210");

    // 14: Malformed ciphertext returns "" safely
    assert.equal(decryptSecret("enc:v1:bad:data"), "");
    assert.equal(decryptSecret("enc:v1:AAAA:BBBB:CCCC"), "");

    // Production fail-closed without fallback to AUTH_SESSION_SECRET
    process.env.NODE_ENV = "production";
    delete process.env.MESSAGING_ENCRYPTION_KEY;
    assert.throws(() => encryptSecret("secret-token"), /MESSAGING_ENCRYPTION_KEY/);
  } finally {
    if (prevKey === undefined) delete process.env.MESSAGING_ENCRYPTION_KEY;
    else process.env.MESSAGING_ENCRYPTION_KEY = prevKey;
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
  }
});
