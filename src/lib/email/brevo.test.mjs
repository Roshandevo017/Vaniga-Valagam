import assert from "node:assert/strict";
import test from "node:test";
import {
  EMAIL_PROVIDERS,
  getEmailConfig,
  getSanitizedEmailStatus,
} from "./config.js";
import { sendViaBrevo } from "./providers/brevo.js";
import {
  clearEmailDedupeCache,
  getEmailLogs,
  getLastEmailError,
  sendTransactionalEmail,
} from "./service.js";
import { EMAIL_TEMPLATE_NAMES, renderEmailTemplate } from "./templates.js";

const ENV_KEYS = [
  "EMAIL_PROVIDER",
  "BREVO_API_KEY",
  "BREVO_API_BASE_URL",
  "EMAIL_FROM_ADDRESS",
  "EMAIL_FROM_NAME",
];

function snapshotEnv() {
  const saved = {};
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  return saved;
}

function restoreEnv(saved) {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
}

test("provider selection: brevo is the only active provider and legacy/unknown values fail closed", () => {
  const saved = snapshotEnv();
  try {
    for (const k of ENV_KEYS) delete process.env[k];
    const defaultCfg = getEmailConfig();
    assert.equal(defaultCfg.provider, EMAIL_PROVIDERS.BREVO);
    assert.equal(defaultCfg.configured, false);
    assert.equal(defaultCfg.sandbox, false);
    assert.ok(defaultCfg.missing.includes("BREVO_API_KEY"));
    assert.ok(defaultCfg.missing.includes("EMAIL_FROM_ADDRESS"));

    process.env.EMAIL_PROVIDER = "brevo";
    process.env.BREVO_API_KEY = "xkeysib-test-fake-key-123456";
    process.env.EMAIL_FROM_ADDRESS = "noreply@example.com";
    process.env.EMAIL_FROM_NAME = "Vaniga Valagam";
    const brevoCfg = getEmailConfig();
    assert.equal(brevoCfg.provider, EMAIL_PROVIDERS.BREVO);
    assert.equal(brevoCfg.configured, true);
    assert.equal(brevoCfg.sandbox, false);

    process.env.EMAIL_PROVIDER = "disabled";
    assert.equal(getEmailConfig().provider, EMAIL_PROVIDERS.DISABLED);
    assert.equal(getEmailConfig().configured, false);

    process.env.EMAIL_PROVIDER = "legacy_sandbox";
    const unknownCfg = getEmailConfig();
    assert.equal(unknownCfg.configured, false);
    assert.match(unknownCfg.missing[0], /Unsupported EMAIL_PROVIDER/);
  } finally {
    restoreEnv(saved);
  }
});

test("brevo adapter: constructs request with api-key header and returns ACCEPTED + messageId", async () => {
  const origFetch = globalThis.fetch;
  let capturedUrl = null;
  let capturedInit = null;

  globalThis.fetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return new Response(JSON.stringify({ messageId: "<msg-123@brevo.test>" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const res = await sendViaBrevo({
      config: {
        provider: "brevo",
        configured: true,
        apiKey: "xkeysib-mock-key-0001",
        fromEmail: "sender@example.com",
        fromName: "Vaniga Valagam",
        baseUrl: "https://api.brevo.com/v3/smtp/email",
      },
      toEmail: "owner@example.com",
      toName: "Owner Name",
      subject: "Welcome",
      text: "Hello text",
      html: "<p>Hello html</p>",
      category: "registration",
    });

    assert.equal(res.ok, true);
    assert.equal(res.provider, "brevo");
    assert.equal(res.deliveryStatus, "ACCEPTED");
    assert.equal(res.messageId, "<msg-123@brevo.test>");
    assert.equal(res.retryable, false);

    assert.equal(capturedUrl, "https://api.brevo.com/v3/smtp/email");
    assert.equal(capturedInit.method, "POST");
    assert.equal(capturedInit.headers["api-key"], "xkeysib-mock-key-0001");
    assert.equal(capturedInit.headers.Authorization, undefined);

    const body = JSON.parse(capturedInit.body);
    assert.deepEqual(body.sender, {
      email: "sender@example.com",
      name: "Vaniga Valagam",
    });
    assert.deepEqual(body.to, [{ email: "owner@example.com", name: "Owner Name" }]);
    assert.equal(body.subject, "Welcome");
    assert.equal(body.htmlContent, "<p>Hello html</p>");
    assert.equal(body.textContent, "Hello text");
    assert.deepEqual(body.tags, ["registration"]);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("brevo adapter: handles missing credentials without calling fetch", async () => {
  const origFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    throw new Error("Should not be called");
  };

  try {
    const resNoKey = await sendViaBrevo({
      config: { configured: false, apiKey: "", fromEmail: "a@b.com", missing: ["BREVO_API_KEY"] },
      toEmail: "to@example.com",
      subject: "Hi",
    });
    assert.equal(resNoKey.ok, false);
    assert.equal(resNoKey.statusCode, 503);
    assert.equal(resNoKey.deliveryStatus, "FAILED");
    assert.equal(called, false);

    const resNoSender = await sendViaBrevo({
      config: { configured: false, apiKey: "xkeysib-mock", fromEmail: "", missing: ["EMAIL_FROM_ADDRESS"] },
      toEmail: "to@example.com",
      subject: "Hi",
    });
    assert.equal(resNoSender.ok, false);
    assert.equal(resNoSender.statusCode, 503);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("brevo adapter: handles timeout and rejection errors with secret redaction", async () => {
  const origFetch = globalThis.fetch;
  const secretKey = "xkeysib-super-secret-token-9999";

  try {
    globalThis.fetch = async () => {
      const err = new Error("aborted");
      err.name = "AbortError";
      throw err;
    };
    const timeoutRes = await sendViaBrevo({
      config: { configured: true, apiKey: secretKey, fromEmail: "a@b.com", fromName: "VV" },
      toEmail: "to@example.com",
      subject: "Test",
    });
    assert.equal(timeoutRes.ok, false);
    assert.equal(timeoutRes.statusCode, 504);
    assert.equal(timeoutRes.retryable, true);
    assert.equal(timeoutRes.deliveryStatus, "FAILED");

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: `Invalid api-key ${secretKey}` }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    const rejRes = await sendViaBrevo({
      config: { configured: true, apiKey: secretKey, fromEmail: "a@b.com", fromName: "VV" },
      toEmail: "to@example.com",
      subject: "Test",
    });
    assert.equal(rejRes.ok, false);
    assert.equal(rejRes.statusCode, 400);
    assert.equal(rejRes.retryable, false);
    assert.ok(!rejRes.error.includes(secretKey), "Secret key must be redacted from error");

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: "Rate limit exceeded" }), {
        status: 429,
        headers: { "Content-Type": "application/json" },
      });
    const rlRes = await sendViaBrevo({
      config: { configured: true, apiKey: secretKey, fromEmail: "a@b.com", fromName: "VV" },
      toEmail: "to@example.com",
      subject: "Test",
    });
    assert.equal(rlRes.ok, false);
    assert.equal(rlRes.retryable, true);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("email service: dispatches via Brevo, deduplicates, logs ACCEPTED, and tracks redacted last error", async () => {
  const saved = snapshotEnv();
  const origFetch = globalThis.fetch;
  let calls = 0;
  clearEmailDedupeCache();

  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ messageId: "<svc-msg-1@brevo.test>" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    process.env.EMAIL_PROVIDER = "brevo";
    process.env.BREVO_API_KEY = "xkeysib-service-test-key";
    process.env.EMAIL_FROM_ADDRESS = "sender@example.com";
    process.env.EMAIL_FROM_NAME = "Vaniga Valagam";

    const first = await sendTransactionalEmail({
      toEmail: "owner@example.com",
      template: "registration",
      variables: { ownerName: "Asha", businessName: "Asha Mart" },
      dedupeKey: "brevo-unit-dedupe-1",
      skipAudit: true,
    });
    assert.equal(first.ok, true);
    assert.equal(first.provider, "brevo");
    assert.equal(first.sandbox, false);
    assert.equal(first.deliveryStatus, "ACCEPTED");
    assert.equal(first.messageId, "<svc-msg-1@brevo.test>");
    assert.equal(calls, 1);

    const dup = await sendTransactionalEmail({
      toEmail: "owner@example.com",
      template: "registration",
      dedupeKey: "brevo-unit-dedupe-1",
      skipAudit: true,
    });
    assert.equal(dup.ok, true);
    assert.equal(dup.duplicate, true);
    assert.equal(calls, 1);

    assert.ok(getEmailLogs(5).some((l) => l.status === "ACCEPTED" && l.provider === "brevo"));
    assert.equal(typeof getLastEmailError() === "string" || getLastEmailError() === null, true);
  } finally {
    globalThis.fetch = origFetch;
    restoreEnv(saved);
  }
});

test("sanitized status never leaks secrets and all 17 templates render cleanly", () => {
  const saved = snapshotEnv();
  try {
    const secret = "xkeysib-never-leak-this-secret";
    process.env.EMAIL_PROVIDER = "brevo";
    process.env.BREVO_API_KEY = secret;
    process.env.EMAIL_FROM_ADDRESS = "sender@example.com";
    const status = getSanitizedEmailStatus({ lastError: `Auth error with ${secret}` });
    const serialized = JSON.stringify(status);
    assert.equal(status.provider, "brevo");
    assert.equal(status.configured, true);
    assert.equal(status.sandbox, false);
    assert.equal(status.apiKeyConfigured, true);
    assert.equal(status.senderConfigured, true);
    assert.ok(!serialized.includes(secret), "Secret must never appear in sanitized status");

    assert.equal(EMAIL_TEMPLATE_NAMES.length, 17);
    for (const name of EMAIL_TEMPLATE_NAMES) {
      const rendered = renderEmailTemplate(name, {
        ownerName: "Owner",
        businessName: "Demo Shop",
        planName: "Standard",
        amount: 499,
        verificationLink: "https://example.com/verify",
      });
      assert.ok(rendered.subject, `Template ${name} must have subject`);
      assert.ok(rendered.html, `Template ${name} must have html`);
      assert.ok(rendered.text, `Template ${name} must have text`);
    }
  } finally {
    restoreEnv(saved);
  }
});
