/**
 * Converts raw database plan codes (e.g. "GOLD_5150", "SILVER_2500", "BASIC_1000", "FREE")
 * into clean, user-friendly display labels (e.g. "Gold Plan", "Silver Plan", "Basic Plan")
 * without altering the underlying database plan code.
 */
export function formatPlanName(planCode, fallbackName = null) {
  const raw = String(planCode || "").trim();
  if (!raw || raw.toUpperCase() === "NONE") {
    return fallbackName ? formatPlanName(fallbackName) : "No Plan";
  }

  // Strip trailing numeric price/tier suffixes (e.g. GOLD_5150 -> GOLD)
  const cleaned = raw.replace(/([_-]\d+)+$/g, "").trim();
  const base = cleaned || raw;

  const words = base
    .split(/[_-\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

  if (words.length === 0) {
    return fallbackName || raw;
  }

  const joined = words.join(" ");
  if (/\bplan$/i.test(joined)) {
    return joined;
  }
  return `${joined} Plan`;
}
