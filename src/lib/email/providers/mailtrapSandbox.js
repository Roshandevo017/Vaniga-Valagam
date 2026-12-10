/**
 * Mailtrap Email Testing Sandbox adapter.
 * Delivers emails strictly to the configured Mailtrap Testing Inbox (never real inboxes).
 */

const REQUEST_TIMEOUT_MS = 12000;

export async function sendViaMailtrapSandbox({
  config,
  toEmail,
  toName,
  subject,
  text,
  html,
  category,
}) {
  if (!config?.configured || !config.apiToken || !config.inboxId) {
    return {
      ok: false,
      provider: "mailtrap_sandbox",
      statusCode: 503,
      retryable: false,
      error: `Mailtrap sandbox is not configured. Missing: ${(config?.missing || []).join(", ") || "credentials"}.`,
    };
  }

  const endpoint = `${config.baseUrl}/${encodeURIComponent(config.inboxId)}`;
  const safeSubject = subject.startsWith("[SANDBOX]") ? subject : `[SANDBOX] ${subject}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: {
          email: config.fromEmail,
          name: config.fromName,
        },
        to: [
          {
            email: toEmail,
            ...(toName ? { name: toName } : {}),
          },
        ],
        subject: safeSubject,
        text,
        html,
        category: category || "vaniga-valagam-sandbox",
      }),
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
      const errMsg =
        (Array.isArray(json?.errors) && json.errors.join("; ")) ||
        json?.message ||
        `Mailtrap sandbox returned HTTP ${res.status}.`;
      return {
        ok: false,
        provider: "mailtrap_sandbox",
        statusCode: res.status,
        retryable,
        error: errMsg,
      };
    }

    const messageId =
      (Array.isArray(json?.message_ids) && json.message_ids[0]) ||
      json?.message_id ||
      `mt_${Date.now()}`;

    return {
      ok: true,
      provider: "mailtrap_sandbox",
      statusCode: res.status,
      retryable: false,
      messageId: String(messageId),
    };
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    return {
      ok: false,
      provider: "mailtrap_sandbox",
      statusCode: isTimeout ? 504 : 502,
      retryable: true,
      error: isTimeout
        ? "Mailtrap sandbox request timed out."
        : err?.message || "Network error contacting Mailtrap sandbox.",
    };
  } finally {
    clearTimeout(timer);
  }
}
