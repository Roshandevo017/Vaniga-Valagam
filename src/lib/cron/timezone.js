/**
 * Shared timezone-aware scheduling helpers for Vaniga Valagam cron jobs.
 */

export const DEFAULT_CRON_TIMEZONE =
  process.env.CRON_DEFAULT_TIMEZONE || "Asia/Kolkata";

/**
 * Resolves a valid IANA timezone, falling back to DEFAULT_CRON_TIMEZONE or UTC.
 */
export function resolveSafeTimeZone(timeZone) {
  const candidate = String(timeZone || DEFAULT_CRON_TIMEZONE).trim() || "UTC";
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return "UTC";
  }
}

/**
 * Formats a Date/ISO string into YYYY-MM-DD in the given IANA timezone.
 */
export function getLocalDateKey(dateInput = new Date(), timeZone = DEFAULT_CRON_TIMEZONE) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const tz = resolveSafeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  if (!year || !month || !day) return null;
  return `${year}-${month}-${day}`;
}

/**
 * Returns local hour (0-23) and minute (0-59) in the given IANA timezone.
 */
export function getLocalTimeParts(dateInput = new Date(), timeZone = DEFAULT_CRON_TIMEZONE) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const tz = resolveSafeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return { hour: hour === 24 ? 0 : hour, minute, timeZone: tz };
}
