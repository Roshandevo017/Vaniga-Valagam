/**
 * Centralized server-only email configuration.
 * Secrets are never exposed to client components.
 */

export const EMAIL_PROVIDERS = {
  MAILTRAP_SANDBOX: "mailtrap_sandbox",
  DISABLED: "disabled",
};

export function getEmailConfig() {
  const rawProvider = String(
    process.env.EMAIL_PROVIDER || EMAIL_PROVIDERS.MAILTRAP_SANDBOX
  )
    .trim()
    .toLowerCase();

  const fromEmail = String(
    process.env.EMAIL_FROM_ADDRESS || "noreply@vanigavalagam.local"
  ).trim();
  const fromName = String(
    process.env.EMAIL_FROM_NAME || "Vaniga Valagam"
  ).trim();

  if (rawProvider === EMAIL_PROVIDERS.DISABLED) {
    return {
      provider: EMAIL_PROVIDERS.DISABLED,
      configured: false,
      sandbox: true,
      fromEmail,
      fromName,
      missing: ["EMAIL_PROVIDER=disabled"],
    };
  }

  // Default: Mailtrap Email Testing Sandbox (development/testing only)
  const apiToken = String(process.env.MAILTRAP_API_TOKEN || "").trim();
  const inboxId = String(process.env.MAILTRAP_INBOX_ID || "").trim();
  const baseUrl = String(
    process.env.MAILTRAP_SANDBOX_BASE_URL || "https://sandbox.api.mailtrap.io/api/send"
  )
    .trim()
    .replace(/\/+$/, "");

  const missing = [];
  if (!apiToken) missing.push("MAILTRAP_API_TOKEN");
  if (!inboxId) missing.push("MAILTRAP_INBOX_ID");

  return {
    provider: EMAIL_PROVIDERS.MAILTRAP_SANDBOX,
    configured: missing.length === 0,
    sandbox: true,
    apiToken,
    inboxId,
    baseUrl,
    fromEmail,
    fromName,
    missing,
  };
}

export function getSanitizedEmailStatus() {
  const cfg = getEmailConfig();
  return {
    provider: cfg.provider,
    configured: cfg.configured,
    sandbox: cfg.sandbox,
    fromEmail: cfg.fromEmail,
    fromName: cfg.fromName,
    inboxConfigured: Boolean(cfg.inboxId),
    missingEnv: cfg.missing,
  };
}
