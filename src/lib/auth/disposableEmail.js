import { domainToASCII } from "node:url";
import { normalizeEmail } from "./config.js";
import disposableDomains from "./disposableEmailDomains.json" with { type: "json" };

export const DISPOSABLE_EMAIL_ERROR_MESSAGE =
  "Temporary or disposable email addresses are not allowed. Please use a permanent email address.";

const DISPOSABLE_DOMAIN_SET = new Set(
  disposableDomains.map((d) => String(d).trim().toLowerCase().replace(/\.+$/, "")).filter(Boolean)
);

/**
 * Extracts and normalizes the domain part of an email address.
 * - Uses existing normalizeEmail() helper.
 * - Lowercases and strips trailing dots.
 * - Converts internationalized domain names (IDN) to ASCII/punycode safely.
 */
export function getEmailDomain(email) {
  const normalized = normalizeEmail(email);
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex === -1) return "";

  const rawDomain = normalized
    .slice(atIndex + 1)
    .trim()
    .toLowerCase()
    .replace(/\.+$/, "");

  if (!rawDomain) return "";

  try {
    const asciiDomain = domainToASCII(rawDomain);
    return (asciiDomain || rawDomain).toLowerCase().replace(/\.+$/, "");
  } catch {
    return rawDomain;
  }
}

/**
 * Returns true if the email address belongs to a known disposable/temporary
 * email domain or any subdomain of one.
 * Uses a blocklist only (never an allowlist).
 */
export function isDisposableEmail(email) {
  const domain = getEmailDomain(email);
  if (!domain) return false;

  if (DISPOSABLE_DOMAIN_SET.has(domain)) {
    return true;
  }

  // Match subdomains (e.g., foo.bar.mailinator.com -> bar.mailinator.com -> mailinator.com)
  const parts = domain.split(".");
  for (let i = 1; i < parts.length - 1; i += 1) {
    const parentDomain = parts.slice(i).join(".");
    if (DISPOSABLE_DOMAIN_SET.has(parentDomain)) {
      return true;
    }
  }

  return false;
}
