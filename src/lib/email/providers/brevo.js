/**
 * Brevo Transactional Email API v3 adapter.
 * Endpoint: POST https://api.brevo.com/v3/smtp/email
 * Secrets (api-key) are strictly server-only and never logged or returned.
 */

const REQUEST_TIMEOUT_MS = 12000;
const DEFAULT_BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

function redactSecret(text, secret) {
  let out = String(text ?? "");
  if (secret && secret.length >= 4) {
    out = out.split(secret).join("[REDACTED]");
  }
  return out
    .replace(/xkeysib-[A-Za-z0-9\-_]+/gi, "[REDACTED]")
    .replace(/api-key\s*[:=]\s*[^\s,;]+/gi, "api-key:[REDACTED]")
    .replace(/authorization\s*[:=]\s*[^\s,;]+/gi, "authorization:[REDACTED]");
}

export async function sendViaBrevo({
  config,
  toEmail,
  toName,
  subject,
  text,
  html,
  category,
}) {
  if (!config?.configured || !config.apiKey || !config.fromEmail) {
    const missingList = Array.isArray(config?.missing) && config.missing.length > 0
      ? config.missing
      : [
          !config?.apiKey ? "BREVO_API_KEY" : null,
          !config?.fromEmail ? "EMAIL_FROM_ADDRESS" : null,
        ].filter(Boolean);
    return {
      ok: false,
      provider: "brevo",
      statusCode: 503,
      retryable: false,
      deliveryStatus: "FAILED",
      error: `Brevo email provider is not configured. Missing: ${missingList.join(", ") || "credentials"}.`,
    };
  }

  const endpoint = String(config.baseUrl || DEFAULT_BREVO_ENDPOINT).trim();
  const payload = {
    sender: {
      email: config.fromEmail,
      ...(config.fromName ? { name: config.fromName } : {}),
    },
    to: [
      {
        email: toEmail,
        ...(toName ? { name: toName } : {}),
      },
    ],
    subject: String(subject || "").trim(),
    ...(html ? { htmlContent: html } : {}),
    ...(text ? { textContent: text } : {}),
    ...(category ? { tags: [String(category).slice(0, 64)] } : {}),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "api-key": config.apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const rawText = await res.text();
    let json = null;
    try {
      json = rawText ? JSON.parse(rawText) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      const rawErr =
        json?.message ||
        json?.error ||
        (Array.isArray(json?.errors) && json.errors.join("; ")) ||
        `Brevo API returned HTTP ${res.status}.`;
      return {
        ok: false,
        provider: "brevo",
        statusCode: res.status,
        retryable,
        deliveryStatus: "FAILED",
        error: redactSecret(rawErr, config.apiKey),
      };
    }

    const messageId = json?.messageId || json?.message_id || null;
    if (!messageId) {
      return {
        ok: false,
        provider: "brevo",
        statusCode: 502,
        retryable: false,
        deliveryStatus: "FAILED",
        error: "Brevo API accepted the request without returning a messageId.",
      };
    }

    return {
      ok: true,
      provider: "brevo",
      statusCode: res.status,
      retryable: false,
      deliveryStatus: "ACCEPTED",
      messageId: String(messageId),
    };
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    const errMsg = isTimeout
      ? "Brevo API request timed out."
      : err?.message || "Network error contacting Brevo API.";
    return {
      ok: false,
      provider: "brevo",
      statusCode: isTimeout ? 504 : 502,
      retryable: true,
      deliveryStatus: "FAILED",
      error: redactSecret(errMsg, config.apiKey),
    };
  } finally {
    clearTimeout(timer);
  }
}
