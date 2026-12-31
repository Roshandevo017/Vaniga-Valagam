/**
 * Centralized server-only email configuration (Brevo Transactional Email).
 * Secrets are never exposed to client components.
 */

export const EMAIL_PROVIDERS = {
  BREVO: "brevo",
  DISABLED: "disabled",
};

function sanitizeErrorMessage(err) {
  if (!err) return null;
  return String(err)
    .replace(/xkeysib-[A-Za-z0-9\-_]+/gi, "[REDACTED]")
    .replace(/api-key\s*[:=]\s*[^\s,;]+/gi, "api-key:[REDACTED]")
    .replace(/authorization\s*[:=]\s*[^\s,;]+/gi, "authorization:[REDACTED]")
    .slice(0, 300);
}

export function getEmailConfig() {
  const rawProvider = String(
    process.env.EMAIL_PROVIDER || EMAIL_PROVIDERS.BREVO
  )
    .trim()
    .toLowerCase();

  const rawFromEmail = String(process.env.EMAIL_FROM_ADDRESS || "").trim();
  const fromName = String(
    process.env.EMAIL_FROM_NAME || "Vaniga Valagam"
  ).trim();

  if (rawProvider === EMAIL_PROVIDERS.DISABLED) {
    return {
      provider: EMAIL_PROVIDERS.DISABLED,
      configured: false,
      sandbox: false,
      fromEmail: rawFromEmail,
      fromName,
      missing: ["EMAIL_PROVIDER=disabled"],
    };
  }

  if (rawProvider === EMAIL_PROVIDERS.BREVO) {
    const apiKey = String(process.env.BREVO_API_KEY || "").trim();
    const baseUrl = String(
      process.env.BREVO_API_BASE_URL || "https://api.brevo.com/v3/smtp/email"
    )
      .trim()
      .replace(/\/+$/, "");

    const missing = [];
    if (!apiKey) missing.push("BREVO_API_KEY");
    if (!rawFromEmail || !rawFromEmail.includes("@")) {
      missing.push("EMAIL_FROM_ADDRESS");
    }

    return {
      provider: EMAIL_PROVIDERS.BREVO,
      configured: missing.length === 0,
      sandbox: false,
      apiKey,
      baseUrl,
      fromEmail: rawFromEmail,
      fromName,
      missing,
    };
  }

  return {
    provider: rawProvider,
    configured: false,
    sandbox: false,
    fromEmail: rawFromEmail,
    fromName,
    missing: [`Unsupported EMAIL_PROVIDER=${rawProvider}. Only "brevo" (or "disabled") is supported.`],
  };
}

export function getSanitizedEmailStatus({ lastError = null } = {}) {
  const cfg = getEmailConfig();
  return {
    provider: cfg.provider,
    configured: cfg.configured,
    sandbox: false,
    fromEmail: cfg.fromEmail || null,
    fromName: cfg.fromName,
    senderConfigured: Boolean(cfg.fromEmail && cfg.fromEmail.includes("@")),
    apiKeyConfigured: Boolean(cfg.apiKey),
    missingEnv: cfg.missing,
    lastError: sanitizeErrorMessage(lastError),
  };
}
