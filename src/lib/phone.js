export const E164_REGEX = /^\+[1-9]\d{1,14}$/;

export const COUNTRY_CODES = [
  { code: "IN", label: "India", dialCode: "91", flag: "🇮🇳", maxNationalLength: 10, placeholder: "9876543210" },
  { code: "US", label: "United States", dialCode: "1", flag: "🇺🇸", maxNationalLength: 10, placeholder: "2025550123" },
  { code: "GB", label: "United Kingdom", dialCode: "44", flag: "🇬🇧", maxNationalLength: 10, placeholder: "7700900123" },
  { code: "AE", label: "United Arab Emirates", dialCode: "971", flag: "🇦🇪", maxNationalLength: 9, placeholder: "501234567" },
  { code: "SG", label: "Singapore", dialCode: "65", flag: "🇸🇬", maxNationalLength: 8, placeholder: "61234567" },
];

export const DEFAULT_COUNTRY = "IN";

export function findCountryByCode(code) {
  return COUNTRY_CODES.find((c) => c.code === code) || COUNTRY_CODES.find((c) => c.code === DEFAULT_COUNTRY);
}

export function findCountryByDialCode(dialCode) {
  return COUNTRY_CODES.find((c) => c.dialCode === dialCode) || COUNTRY_CODES.find((c) => c.code === DEFAULT_COUNTRY);
}

/**
 * Strip everything except digits and a leading plus.
 */
export function cleanPhoneInput(value) {
  const cleaned = String(value || "")
    .replace(/[^+\d]/g, "")
    .replace(/^\++/, "+");
  return cleaned;
}

/**
 * Normalize any phone input into E.164 format using a default country when no dial code is present.
 * Returns null if empty.
 */
export function normalizePhoneToE164(value, defaultCountryCode = DEFAULT_COUNTRY) {
  const cleaned = cleanPhoneInput(value);
  if (!cleaned) return null;

  const country = cleaned.startsWith("+") ? findCountryByDialCode(extractDialCode(cleaned)) : findCountryByCode(defaultCountryCode);

  if (cleaned.startsWith("+")) {
    const digits = cleaned.slice(1);
    if (!E164_REGEX.test(cleaned)) return null;
    return `+${digits}`;
  }

  const digits = cleaned.replace(/^0+/, "");
  if (!digits) return null;
  const e164 = `+${country.dialCode}${digits}`;
  return E164_REGEX.test(e164) ? e164 : null;
}

/**
 * Extract dial code digits from an E.164 string (e.g. "+919876543210" -> "91").
 */
export function extractDialCode(e164) {
  const match = String(e164 || "").match(/^\+(\d+)/);
  if (!match) return "";
  const digits = match[1];
  const sorted = [...COUNTRY_CODES].sort((a, b) => b.dialCode.length - a.dialCode.length);
  const found = sorted.find((c) => digits.startsWith(c.dialCode));
  return found ? found.dialCode : digits;
}

/**
 * Validate E.164 format and per-country national-number max length.
 * Returns { valid, normalized, error }.
 */
export function validatePhone(value, defaultCountryCode = DEFAULT_COUNTRY) {
  if (!value || String(value).trim() === "") {
    return { valid: true, normalized: null, error: null };
  }

  const normalized = normalizePhoneToE164(value, defaultCountryCode);
  if (!normalized) {
    return {
      valid: false,
      normalized: null,
      error: "Enter a valid phone number with country code (e.g., +919876543210).",
    };
  }

  if (!E164_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized: null,
      error: "Enter a valid E.164 phone number (e.g., +919876543210).",
    };
  }

  const dialCode = extractDialCode(normalized);
  const country = findCountryByDialCode(dialCode);
  const nationalNumber = normalized.slice(`+${country.dialCode}`.length);

  if (nationalNumber.length > country.maxNationalLength) {
    return {
      valid: false,
      normalized,
      error: `Phone number too long for ${country.label}. Max ${country.maxNationalLength} digits after country code.`,
    };
  }

  return { valid: true, normalized, error: null };
}

/**
 * Validate a raw national-number input against the selected country's max length.
 * Returns the clamped national-number digits (no country code).
 */
export function clampNationalNumber(digits, country) {
  const clean = String(digits || "").replace(/\D/g, "").replace(/^0+/, "");
  if (clean.length > country.maxNationalLength) {
    return clean.slice(0, country.maxNationalLength);
  }
  return clean;
}
