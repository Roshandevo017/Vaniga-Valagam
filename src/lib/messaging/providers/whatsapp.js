import { timingSafeCompare } from "../crypto.js";

const DEFAULT_API_VERSION = "v21.0";

function normalizeWaRecipient(phone) {
  return String(phone || "").replace(/[^\d]/g, "");
}

export function isWhatsAppConfigured(cfg = {}) {
  return Boolean(
    cfg.enabled !== false &&
      String(cfg.phoneNumberId || "").trim() &&
      String(cfg.accessToken || "").trim()
  );
}

/**
 * Verifies Meta WhatsApp webhook subscription challenge (GET request).
 */
export function verifyWhatsAppWebhookChallenge({ mode, token, challenge, expectedToken }) {
  if (mode !== "subscribe" || !challenge || !expectedToken) {
    return { ok: false, status: 403, error: "Webhook verification failed." };
  }
  if (!timingSafeCompare(token, expectedToken)) {
    return { ok: false, status: 403, error: "Invalid webhook verify token." };
  }
  return { ok: true, status: 200, challenge: String(challenge) };
}

/**
 * Sends a message via the real Meta WhatsApp Cloud API.
 * Never fabricates success — returns CONFIGURATION_REQUIRED when credentials are absent.
 */
export async function sendWhatsAppCloudMessage({
  config = {},
  toPhone,
  templateName = null,
  languageCode = "en_US",
  bodyParameters = [],
  textBody = "",
  documentUrl = null,
  documentFilename = null,
  documentCaption = null,
  fetchImpl = fetch,
}) {
  if (!isWhatsAppConfigured(config)) {
    return {
      ok: false,
      status: "CONFIG_REQUIRED",
      retryable: false,
      provider: "META_WHATSAPP_CLOUD",
      error: "WhatsApp Cloud API credentials (Phone Number ID and Access Token) are not configured.",
    };
  }

  const recipient = normalizeWaRecipient(toPhone);
  if (!recipient || recipient.length < 8) {
    return {
      ok: false,
      status: "FAILED",
      retryable: false,
      provider: "META_WHATSAPP_CLOUD",
      error: "Invalid recipient phone number for WhatsApp.",
    };
  }

  const apiVersion = String(config.apiVersion || DEFAULT_API_VERSION).trim() || DEFAULT_API_VERSION;
  const phoneNumberId = String(config.phoneNumberId).trim();
  const accessToken = String(config.accessToken).trim();
  const url = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}/messages`;

  let payload;
  if (documentUrl) {
    payload = {
      messaging_product: "whatsapp",
      to: recipient,
      type: "document",
      document: {
        link: String(documentUrl),
        filename: String(documentFilename || "invoice.pdf").slice(0, 120),
        ...(documentCaption ? { caption: String(documentCaption).slice(0, 1024) } : {}),
      },
    };
  } else if (templateName) {
    const components = [];
    if (Array.isArray(bodyParameters) && bodyParameters.length > 0) {
      components.push({
        type: "body",
        parameters: bodyParameters,
      });
    }
    payload = {
      messaging_product: "whatsapp",
      to: recipient,
      type: "template",
      template: {
        name: String(templateName).trim(),
        language: { code: String(languageCode || "en_US").trim() },
        ...(components.length > 0 ? { components } : {}),
      },
    };
  } else {
    payload = {
      messaging_product: "whatsapp",
      to: recipient,
      type: "text",
      text: {
        preview_url: false,
        body: String(textBody || "").slice(0, 4096),
      },
    };
  }

  const startedAt = Date.now();
  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const latencyMs = Date.now() - startedAt;
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const errMsg =
        data?.error?.message ||
        data?.error?.error_user_msg ||
        `WhatsApp Cloud API returned HTTP ${res.status}`;
      const retryable = res.status === 429 || res.status >= 500;
      return {
        ok: false,
        status: "FAILED",
        retryable,
        statusCode: res.status,
        latencyMs,
        provider: "META_WHATSAPP_CLOUD",
        error: String(errMsg).slice(0, 400),
      };
    }

    const messageId = data?.messages?.[0]?.id || null;
    return {
      ok: true,
      status: "SENT",
      acceptedByProvider: true,
      retryable: false,
      statusCode: res.status,
      latencyMs,
      provider: "META_WHATSAPP_CLOUD",
      providerMessageId: messageId,
    };
  } catch (err) {
    return {
      ok: false,
      status: "FAILED",
      retryable: true,
      latencyMs: Date.now() - startedAt,
      provider: "META_WHATSAPP_CLOUD",
      error: String(err?.message || "Network error calling WhatsApp Cloud API.").slice(0, 400),
    };
  }
}

/**
 * Fetches live WhatsApp Business message template approval statuses from Meta Graph API.
 */
export async function fetchWhatsAppTemplatesFromMeta(config = {}) {
  const wabaId = String(config.wabaId || "").trim();
  const accessToken = String(config.accessToken || "").trim();
  if (!wabaId || !accessToken) {
    return {
      ok: false,
      status: "CONFIG_REQUIRED",
      error: "WABA ID and Access Token are required to sync templates from Meta.",
      templates: [],
    };
  }
  const apiVersion = String(config.apiVersion || DEFAULT_API_VERSION).trim() || DEFAULT_API_VERSION;
  const url = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(wabaId)}/message_templates?limit=100`;

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: "FAILED",
        error: data?.error?.message || `Meta Graph API returned HTTP ${res.status}`,
        templates: [],
      };
    }
    return {
      ok: true,
      status: "HEALTHY",
      templates: Array.isArray(data?.data) ? data.data : [],
    };
  } catch (err) {
    return {
      ok: false,
      status: "FAILED",
      error: String(err?.message || "Unable to reach Meta Graph API."),
      templates: [],
    };
  }
}

/**
 * Probes the WhatsApp Cloud API phone number endpoint to verify live connectivity.
 */
export async function checkWhatsAppProviderHealth(config = {}) {
  if (!isWhatsAppConfigured(config)) {
    return {
      ok: false,
      status: "CONFIG_REQUIRED",
      message: "WhatsApp Cloud API credentials are missing.",
      checkedAt: new Date().toISOString(),
    };
  }
  const apiVersion = String(config.apiVersion || DEFAULT_API_VERSION).trim() || DEFAULT_API_VERSION;
  const url = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(config.phoneNumberId)}?fields=id,display_phone_number,verified_name,quality_rating`;
  const startedAt = Date.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${config.accessToken}` },
    });
    const latencyMs = Date.now() - startedAt;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: "DEGRADED",
        latencyMs,
        message: data?.error?.message || `Graph API returned HTTP ${res.status}`,
        checkedAt: new Date().toISOString(),
      };
    }
    return {
      ok: true,
      status: "HEALTHY",
      latencyMs,
      displayPhoneNumber: data?.display_phone_number || null,
      verifiedName: data?.verified_name || null,
      qualityRating: data?.quality_rating || null,
      checkedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      status: "UNREACHABLE",
      latencyMs: Date.now() - startedAt,
      message: String(err?.message || "Network error probing WhatsApp Cloud API."),
      checkedAt: new Date().toISOString(),
    };
  }
}
