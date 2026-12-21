import { renderTemplateString } from "../catalog.js";

export const SMS_PROVIDER_TYPES = ["NONE", "GENERIC_HTTP", "TWILIO", "MSG91"];

export function isSmsConfigured(cfg = {}) {
  if (cfg.enabled === false) return false;
  const provider = String(cfg.provider || "NONE").toUpperCase();
  if (provider === "TWILIO") {
    return Boolean(cfg.accountSid && cfg.apiKey && cfg.fromNumber);
  }
  if (provider === "MSG91") {
    return Boolean(cfg.apiKey && cfg.senderId);
  }
  if (provider === "GENERIC_HTTP") {
    return Boolean(cfg.apiUrl && String(cfg.apiUrl).startsWith("https://"));
  }
  return false;
}

/**
 * Dispatches an SMS using the configured real SMS provider.
 * Never fabricates success — returns CONFIG_REQUIRED when credentials are absent.
 */
export async function sendSmsMessage({
  config = {},
  toPhone,
  messageBody,
  dltTemplateId = null,
}) {
  const provider = String(config.provider || "NONE").toUpperCase();
  if (!isSmsConfigured(config)) {
    return {
      ok: false,
      status: "CONFIG_REQUIRED",
      retryable: false,
      provider,
      error: "SMS provider credentials are not configured.",
    };
  }

  const recipient = String(toPhone || "").trim();
  const body = String(messageBody || "").trim().slice(0, 1000);
  if (!recipient || !body) {
    return {
      ok: false,
      status: "FAILED",
      retryable: false,
      provider,
      error: "Recipient phone number and message body are required for SMS.",
    };
  }

  const startedAt = Date.now();
  try {
    if (provider === "TWILIO") {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`;
      const auth = Buffer.from(`${config.accountSid}:${config.apiKey}`).toString("base64");
      const form = new URLSearchParams({
        To: recipient,
        From: String(config.fromNumber).trim(),
        Body: body,
      });
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });
      const latencyMs = Date.now() - startedAt;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          status: "FAILED",
          retryable: res.status === 429 || res.status >= 500,
          statusCode: res.status,
          latencyMs,
          provider,
          error: String(data?.message || `Twilio returned HTTP ${res.status}`).slice(0, 400),
        };
      }
      return {
        ok: true,
        status: "SENT",
        retryable: false,
        statusCode: res.status,
        latencyMs,
        provider,
        providerMessageId: data?.sid || null,
      };
    }

    if (provider === "MSG91") {
      const mobile = recipient.replace(/[^\d]/g, "");
      const payload = {
        sender: String(config.senderId).trim(),
        route: "4",
        country: "91",
        sms: [
          {
            message: body,
            to: [mobile],
            ...(dltTemplateId ? { template_id: String(dltTemplateId).trim() } : {}),
          },
        ],
      };
      const res = await fetch("https://api.msg91.com/api/v2/sendsms", {
        method: "POST",
        headers: {
          authkey: String(config.apiKey).trim(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      const latencyMs = Date.now() - startedAt;
      const data = await res.json().catch(() => ({}));
      if (!res.ok || String(data?.type || "").toLowerCase() === "error") {
        return {
          ok: false,
          status: "FAILED",
          retryable: res.status === 429 || res.status >= 500,
          statusCode: res.status,
          latencyMs,
          provider,
          error: String(data?.message || `MSG91 returned HTTP ${res.status}`).slice(0, 400),
        };
      }
      return {
        ok: true,
        status: "SENT",
        retryable: false,
        statusCode: res.status,
        latencyMs,
        provider,
        providerMessageId: data?.message || data?.request_id || null,
      };
    }

    // GENERIC_HTTP provider
    const headers = { "Content-Type": "application/json" };
    if (config.apiKey) {
      const headerName = String(config.authHeaderName || "Authorization").trim();
      headers[headerName] =
        headerName.toLowerCase() === "authorization" && !String(config.apiKey).startsWith("Bearer ")
          ? `Bearer ${config.apiKey}`
          : String(config.apiKey);
    }
    const rawPayloadTemplate =
      config.payloadTemplate ||
      JSON.stringify({
        to: "{{to}}",
        message: "{{message}}",
        senderId: "{{senderId}}",
        dltTemplateId: "{{dltTemplateId}}",
      });
    const renderedBody = renderTemplateString(rawPayloadTemplate, {
      to: recipient,
      message: body,
      senderId: config.senderId || "",
      dltTemplateId: dltTemplateId || "",
    });
    const res = await fetch(String(config.apiUrl).trim(), {
      method: "POST",
      headers,
      body: renderedBody,
    });
    const latencyMs = Date.now() - startedAt;
    const text = await res.text().catch(() => "");
    let parsed = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = {};
    }
    if (!res.ok) {
      return {
        ok: false,
        status: "FAILED",
        retryable: res.status === 429 || res.status >= 500,
        statusCode: res.status,
        latencyMs,
        provider,
        error: String(parsed?.error || parsed?.message || `SMS gateway returned HTTP ${res.status}`).slice(0, 400),
      };
    }
    return {
      ok: true,
      status: "SENT",
      retryable: false,
      statusCode: res.status,
      latencyMs,
      provider,
      providerMessageId: parsed?.id || parsed?.messageId || parsed?.sid || null,
    };
  } catch (err) {
    return {
      ok: false,
      status: "FAILED",
      retryable: true,
      latencyMs: Date.now() - startedAt,
      provider,
      error: String(err?.message || "Network error sending SMS.").slice(0, 400),
    };
  }
}

export function checkSmsProviderHealth(config = {}) {
  const provider = String(config.provider || "NONE").toUpperCase();
  if (!isSmsConfigured(config)) {
    return {
      ok: false,
      status: "CONFIG_REQUIRED",
      provider,
      message: "SMS provider credentials are not configured.",
      checkedAt: new Date().toISOString(),
    };
  }
  return {
    ok: true,
    status: "CONFIGURED",
    provider,
    message: `${provider} credentials are configured and ready for outbound dispatch.`,
    checkedAt: new Date().toISOString(),
  };
}
