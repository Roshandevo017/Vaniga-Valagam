export const AUTH_CONFIG = {
  sessionCookieName: "vv_session",
  customerSessionCookieName: "vv_customer_session",
  sessionTtlSeconds: 60 * 60 * 8, // 8 hours
  resetTokenTtlSeconds: 60 * 15, // 15 minutes
  maxLoginAttempts: 5,
  lockoutWindowMs: 15 * 60 * 1000, // 15 minutes
  // Configured identifier modes: "both" | "email" | "phone"
  allowedLoginModes: process.env.AUTH_ALLOWED_IDENTIFIERS || "both",
};

export function getSessionSecret() {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SESSION_SECRET must be configured with at least 32 characters in production.");
  }
  // Development-only fallback secret; never used in production builds.
  return "vv-dev-only-session-secret-change-before-production-2026";
}

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function normalizePhone(phone) {
  const cleaned = String(phone || "").trim().replace(/[\s()-]/g, "");
  return cleaned;
}

export function isValidEmail(value) {
  const email = normalizeEmail(value);
  if (!email || email.length > 255) return false;
  if (email.includes("..")) return false;
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email);
}

export function isValidPhone(value) {
  return /^\+?[1-9]\d{7,14}$/.test(value);
}
