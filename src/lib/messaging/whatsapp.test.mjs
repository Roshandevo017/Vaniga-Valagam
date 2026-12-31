import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  classifyInboundConsentKeyword,
  evaluateCustomerConsent,
  isWithinWhatsAppServiceWindow,
  MESSAGING_CHANNELS,
  MESSAGING_EVENTS,
  MESSAGING_FEATURE_KEYS,
} from "./catalog.js";
import { encryptSecret } from "./crypto.js";
import {
  processWhatsAppWebhookPayload,
  retryMessageDispatch,
} from "./engine.js";
import {
  sendWhatsAppCloudMessage,
  verifyWhatsAppWebhookChallenge,
} from "./providers/whatsapp.js";

test("WhatsApp-only catalog: no SMS channel or SMS feature flag remains", () => {
  assert.deepEqual(MESSAGING_CHANNELS, ["WHATSAPP"]);
  assert.equal("SMS" in MESSAGING_FEATURE_KEYS, false);
  assert.equal(MESSAGING_FEATURE_KEYS.WHATSAPP, "WHATSAPP_NOTIFICATIONS");

  const pickupOtpEvent = MESSAGING_EVENTS.find((e) => e.key === "PICKUP_OTP");
  assert.ok(pickupOtpEvent);
  assert.equal(pickupOtpEvent.category, "AUTHENTICATION");

  for (const ev of MESSAGING_EVENTS) {
    assert.equal("SMS" in ev.defaultChannels, false, `SMS default channel left on ${ev.key}`);
  }
});

test("SMS provider file and SMS env variables are removed", () => {
  assert.equal(
    fs.existsSync(path.resolve(process.cwd(), "src/lib/messaging/providers/sms.js")),
    false
  );
  const envExample = fs.readFileSync(path.resolve(process.cwd(), ".env.example"), "utf8");
  assert.equal(/SMS_PROVIDER|SMS_API_KEY|SMS_SENDER_ID/.test(envExample), false);
});

test("WhatsApp provider: sends approved template payload using mocked Meta Graph API", async () => {
  let capturedUrl = "";
  let capturedBody = null;
  const mockFetch = async (url, init) => {
    capturedUrl = String(url);
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({ messages: [{ id: "wamid.mock.123" }] }),
    };
  };

  const res = await sendWhatsAppCloudMessage({
    config: {
      enabled: true,
      apiVersion: "v21.0",
      phoneNumberId: "1234567890",
      accessToken: "mock-token",
    },
    toPhone: "+919876543210",
    templateName: "vv_order_confirmation",
    languageCode: "en_US",
    bodyParameters: [
      { type: "text", text: "Arun" },
      { type: "text", text: "ORD-101" },
    ],
    fetchImpl: mockFetch,
  });

  assert.equal(res.ok, true);
  assert.equal(res.status, "SENT");
  assert.equal(res.acceptedByProvider, true);
  assert.equal(res.providerMessageId, "wamid.mock.123");
  assert.match(capturedUrl, /graph\.facebook\.com\/v21\.0\/1234567890\/messages/);
  assert.equal(capturedBody.type, "template");
  assert.equal(capturedBody.template.name, "vv_order_confirmation");
  assert.equal(capturedBody.template.components[0].parameters.length, 2);
});

test("WhatsApp webhook challenge verification uses timing-safe compare", () => {
  const ok = verifyWhatsAppWebhookChallenge({
    mode: "subscribe",
    token: "verify-123",
    challenge: "abc-challenge",
    expectedToken: "verify-123",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.challenge, "abc-challenge");

  const bad = verifyWhatsAppWebhookChallenge({
    mode: "subscribe",
    token: "wrong-token",
    challenge: "abc-challenge",
    expectedToken: "verify-123",
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.status, 403);
});

test("Consent separation: STOP/UNSUBSCRIBE blocks promotional only, keeps transactional allowed", () => {
  assert.deepEqual(classifyInboundConsentKeyword(" stop "), {
    action: "OPT_OUT",
    keyword: "STOP",
  });
  assert.deepEqual(classifyInboundConsentKeyword("Unsubscribe"), {
    action: "OPT_OUT",
    keyword: "UNSUBSCRIBE",
  });

  const afterStop = JSON.stringify({
    whatsappOptIn: true,
    marketingOptIn: false,
    marketingOptedOutAt: "2026-12-30T10:00:00.000Z",
    optOutReason: "WHATSAPP_INCOMING_STOP",
  });

  // Promotional blocked
  const promo = evaluateCustomerConsent(afterStop, "WHATSAPP", { isPromotional: true });
  assert.equal(promo.allowed, false);
  assert.equal(promo.reason, "MARKETING_OPTED_OUT");

  // Transactional allowed
  const tx = evaluateCustomerConsent(afterStop, "WHATSAPP", { isPromotional: false });
  assert.equal(tx.allowed, true);
});

test("24-hour customer service window helper", () => {
  const now = Date.now();
  assert.equal(isWithinWhatsAppServiceWindow(now - 2 * 3600_000, now), true);
  assert.equal(isWithinWhatsAppServiceWindow(now - 25 * 3600_000, now), false);
  assert.equal(isWithinWhatsAppServiceWindow(null, now), false);
});

test("Webhook deduplication & incoming STOP message handling", async () => {
  const dedupeStore = new Set();
  const customer = {
    id: "22222222-2222-4222-8222-222222222222",
    businessId: "33333333-3333-4333-8333-333333333333",
    phone: "+919876543210",
    communicationPreferencesJson: JSON.stringify({
      whatsappOptIn: true,
      marketingOptIn: true,
    }),
  };

  const mockGraphql = async (query, vars) => {
    if (query.includes("FindWaWebhookDedupe")) {
      return {
        platformAuditLogs: dedupeStore.has(vars.reason) ? [{ id: "dup-1" }] : [],
      };
    }
    if (query.includes("InsertWaWebhookDedupe")) {
      dedupeStore.add(vars.reason);
      return { platformAuditLog_insert: { id: "log-1" } };
    }
    if (query.includes("FindCustomersForWaInbound")) {
      return { customers: [customer] };
    }
    if (query.includes("UpdateCustomerWaInbound")) {
      customer.communicationPreferencesJson = vars.json;
      return { customer_update: { id: customer.id } };
    }
    return {};
  };

  const inboundStopPayload = {
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                {
                  id: "wamid.inbound.stop.1",
                  from: "919876543210",
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  type: "text",
                  text: { body: "STOP" },
                },
              ],
            },
          },
        ],
      },
    ],
  };

  const first = await processWhatsAppWebhookPayload(inboundStopPayload, {
    graphqlExec: mockGraphql,
    scopedBusinessId: customer.businessId,
  });
  assert.equal(first.incomingMessages, 1);
  assert.equal(first.optOutUpdates, 1);
  assert.equal(first.deduplicatedEvents, 0);

  const prefs = JSON.parse(customer.communicationPreferencesJson);
  assert.equal(prefs.marketingOptIn, false);
  assert.ok(prefs.marketingOptedOutAt);
  assert.equal(prefs.whatsappOptIn, true);
  assert.ok(prefs.lastInboundMessageAt);

  // Re-deliver same webhook event -> deduplicated
  const second = await processWhatsAppWebhookPayload(inboundStopPayload, {
    graphqlExec: mockGraphql,
    scopedBusinessId: customer.businessId,
  });
  assert.equal(second.deduplicatedEvents, 1);
  assert.equal(second.incomingMessages, 0);
});

test("Retry preserves original template name and body parameters (never downgrades to plain text)", async () => {
  const prevKey = process.env.MESSAGING_ENCRYPTION_KEY;
  process.env.MESSAGING_ENCRYPTION_KEY = "test-retry-encryption-key-32bytes!";
  try {
    const dispatchId = "44444444-4444-4444-8444-444444444444";
    const businessId = "55555555-5555-4555-8555-555555555555";
    const enc = encryptSecret(
      JSON.stringify({
        recipientPhone: "+919876543210",
        renderedBody: "Order ORD-777 confirmed",
        useApprovedTemplate: true,
        templateName: "vv_order_confirmation",
        languageCode: "en_US",
        bodyParameters: [
          { type: "text", text: "Karthik" },
          { type: "text", text: "ORD-777" },
        ],
      })
    );

    let sentArgs = null;
    const res = await retryMessageDispatch(
      { business: { id: businessId } },
      dispatchId,
      {
        allowGlobal: false,
        graphqlExec: async (query) => {
          if (query.includes("GetDispatchLog")) {
            return {
              platformAuditLog: {
                id: dispatchId,
                targetType: "MESSAGING_DISPATCH",
                targetId: businessId,
                metadataJson: JSON.stringify({
                  businessId,
                  channel: "WHATSAPP",
                  attempts: 1,
                  useApprovedTemplate: true,
                  templateName: "vv_order_confirmation",
                  languageCode: "en_US",
                  encryptedRetryPayload: enc,
                }),
              },
            };
          }
          return { platformAuditLog_update: { id: dispatchId } };
        },
        getBusinessConfig: async () => ({
          effectiveProviders: {
            whatsapp: { enabled: true, phoneNumberId: "123", accessToken: "tok" },
          },
        }),
        sendWhatsApp: async (args) => {
          sentArgs = args;
          return { ok: true, status: "SENT", provider: "META_WHATSAPP_CLOUD", providerMessageId: "wamid.retry.1" };
        },
      }
    );

    assert.equal(res.ok, true);
    assert.equal(res.status, "SENT");
    assert.equal(sentArgs.templateName, "vv_order_confirmation");
    assert.equal(sentArgs.languageCode, "en_US");
    assert.equal(sentArgs.bodyParameters.length, 2);
    assert.equal(sentArgs.textBody, "");
  } finally {
    if (prevKey === undefined) delete process.env.MESSAGING_ENCRYPTION_KEY;
    else process.env.MESSAGING_ENCRYPTION_KEY = prevKey;
  }
});

test("Retry enforces 24-hour customer service window for free-form messages", async () => {
  const prevKey = process.env.MESSAGING_ENCRYPTION_KEY;
  process.env.MESSAGING_ENCRYPTION_KEY = "test-retry-encryption-key-32bytes!";
  try {
    const dispatchId = "66666666-6666-4666-8666-666666666666";
    const businessId = "77777777-7777-4777-8777-777777777777";
    const enc = encryptSecret(
      JSON.stringify({
        recipientPhone: "+919876543210",
        renderedBody: "Free-form follow-up",
        useApprovedTemplate: false,
        lastInboundMessageAt: new Date(Date.now() - 30 * 3600_000).toISOString(),
      })
    );

    let sendCalled = false;
    const res = await retryMessageDispatch(
      { business: { id: businessId } },
      dispatchId,
      {
        allowGlobal: false,
        graphqlExec: async (query) => {
          if (query.includes("GetDispatchLog")) {
            return {
              platformAuditLog: {
                id: dispatchId,
                targetType: "MESSAGING_DISPATCH",
                targetId: businessId,
                metadataJson: JSON.stringify({
                  businessId,
                  channel: "WHATSAPP",
                  attempts: 1,
                  useApprovedTemplate: false,
                  encryptedRetryPayload: enc,
                }),
              },
            };
          }
          return { platformAuditLog_update: { id: dispatchId } };
        },
        getBusinessConfig: async () => ({
          effectiveProviders: { whatsapp: { enabled: true, phoneNumberId: "123", accessToken: "tok" } },
        }),
        sendWhatsApp: async () => {
          sendCalled = true;
          return { ok: true, status: "SENT" };
        },
      }
    );

    assert.equal(sendCalled, false);
    assert.equal(res.ok, false);
    assert.equal(res.status, "WINDOW_EXPIRED");
  } finally {
    if (prevKey === undefined) delete process.env.MESSAGING_ENCRYPTION_KEY;
    else process.env.MESSAGING_ENCRYPTION_KEY = prevKey;
  }
});

test("RBAC cross-business isolation: business A cannot retry business B dispatch", async () => {
  const dispatchId = "88888888-8888-4888-8888-888888888888";
  const res = await retryMessageDispatch(
    { business: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" } },
    dispatchId,
    {
      allowGlobal: false,
      graphqlExec: async () => ({
        platformAuditLog: {
          id: dispatchId,
          targetType: "MESSAGING_DISPATCH",
          targetId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          metadataJson: JSON.stringify({ channel: "WHATSAPP" }),
        },
      }),
    }
  );
  assert.equal(res.ok, false);
  assert.equal(res.status, 403);
  assert.equal(res.code, "FORBIDDEN");
});
