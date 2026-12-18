/**
 * Provider-configurable reverse-geocoding service with:
 * - Coordinate rounding (~110m precision) to maximize cache hits
 * - In-memory TTL cache + in-flight request deduplication
 * - Nominatim public usage policy throttling (min 1100ms between upstream calls)
 * - HTTP 429 / transient error handling with exponential backoff
 * - Graceful failure (returns { ok: false, addressUnavailable: true }) so branch
 *   selection and Haversine distance calculation never depend on address lookup.
 */

import { isValidCoordinates } from "./location.js";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const CACHE_MAX_ENTRIES = 1000;
const NOMINATIM_MIN_INTERVAL_MS = 1100;
const DEFAULT_TIMEOUT_MS = 5000;
const MAX_RETRIES = 2;

const globalForGeocode = globalThis;
if (!globalForGeocode.__vvGeocodeRuntime) {
  globalForGeocode.__vvGeocodeRuntime = {
    cache: new Map(),
    inFlight: new Map(),
    lastUpstreamAt: 0,
    rateLimitedUntil: 0,
    queue: Promise.resolve(),
  };
}
const runtime = globalForGeocode.__vvGeocodeRuntime;

export function getCoordinateCacheKey(lat, lng, precision = 3) {
  return `${Number(lat).toFixed(precision)},${Number(lng).toFixed(precision)}`;
}

function getCachedEntry(key) {
  const entry = runtime.cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    runtime.cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedEntry(key, value, ttlMs = CACHE_TTL_MS) {
  if (runtime.cache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = runtime.cache.keys().next().value;
    if (oldestKey !== undefined) runtime.cache.delete(oldestKey);
  }
  runtime.cache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

function formatNominatimAddress(data) {
  const addr = data?.address || {};
  const locality =
    addr.suburb ||
    addr.neighbourhood ||
    addr.quarter ||
    addr.village ||
    addr.town ||
    addr.city_district ||
    addr.city ||
    "";
  const city = addr.city || addr.town || addr.state_district || addr.county || "";
  const state = addr.state || "";
  const postalCode = addr.postcode || "";

  const parts = [];
  if (locality) parts.push(locality);
  if (city && city.toLowerCase() !== locality.toLowerCase()) parts.push(city);
  if (state) parts.push(state);

  const shortLabel = parts.join(", ") || data?.display_name || "";
  return {
    formatted: shortLabel,
    displayName: data?.display_name || shortLabel,
    locality,
    city,
    state,
    postalCode,
    country: addr.country || "",
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function enqueueUpstream(fn) {
  const run = runtime.queue.then(fn, fn);
  runtime.queue = run.catch(() => {});
  return run;
}

async function fetchFromNominatim(lat, lng) {
  const baseUrl = (
    process.env.NOMINATIM_BASE_URL || "https://nominatim.openstreetmap.org"
  ).replace(/\/+$/, "");
  const userAgent =
    process.env.NOMINATIM_USER_AGENT ||
    "VanigaValagamStorefront/1.0 (https://vanigavalagam.com)";
  const email = process.env.NOMINATIM_EMAIL || "";

  const url = new URL(`${baseUrl}/reverse`);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("zoom", "16");
  url.searchParams.set("addressdetails", "1");
  if (email) {
    url.searchParams.set("email", email);
  }

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const now = Date.now();
    if (runtime.rateLimitedUntil > now) {
      return {
        ok: false,
        status: 429,
        code: "RATE_LIMITED",
        addressUnavailable: true,
        retryAfterSeconds: Math.ceil((runtime.rateLimitedUntil - now) / 1000),
      };
    }

    const waitMs = Math.max(0, runtime.lastUpstreamAt + NOMINATIM_MIN_INTERVAL_MS - now);
    if (waitMs > 0) {
      await sleep(waitMs);
    }

    runtime.lastUpstreamAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const res = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": userAgent,
        },
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timer);

      if (res.status === 429) {
        const retryHeader = Number(res.headers.get("retry-after") || 0);
        const backoffMs =
          retryHeader > 0 ? retryHeader * 1000 : Math.min(30000, 2000 * Math.pow(2, attempt));
        runtime.rateLimitedUntil = Date.now() + backoffMs;
        if (attempt < MAX_RETRIES && backoffMs <= 4000) {
          await sleep(backoffMs);
          continue;
        }
        return {
          ok: false,
          status: 429,
          code: "RATE_LIMITED",
          addressUnavailable: true,
          retryAfterSeconds: Math.ceil(backoffMs / 1000),
        };
      }

      if (res.status >= 500) {
        if (attempt < MAX_RETRIES) {
          await sleep(600 * Math.pow(2, attempt));
          continue;
        }
        return {
          ok: false,
          status: res.status,
          code: "UPSTREAM_UNAVAILABLE",
          addressUnavailable: true,
        };
      }

      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          code: "GEOCODE_FAILED",
          addressUnavailable: true,
        };
      }

      const data = await res.json();
      if (data?.error) {
        return {
          ok: false,
          status: 404,
          code: "ADDRESS_NOT_FOUND",
          addressUnavailable: true,
        };
      }

      return {
        ok: true,
        provider: "nominatim",
        address: formatNominatimAddress(data),
      };
    } catch {
      clearTimeout(timer);
      if (attempt < MAX_RETRIES) {
        await sleep(500 * Math.pow(2, attempt));
        continue;
      }
      return {
        ok: false,
        status: 503,
        code: "GEOCODE_TIMEOUT",
        addressUnavailable: true,
      };
    }
  }

  return { ok: false, status: 503, code: "GEOCODE_FAILED", addressUnavailable: true };
}

const PROVIDERS = {
  nominatim: fetchFromNominatim,
};

async function searchNominatimAddress(queryText, countryCode = "") {
  const baseUrl = (
    process.env.NOMINATIM_BASE_URL || "https://nominatim.openstreetmap.org"
  ).replace(/\/+$/, "");
  const userAgent =
    process.env.NOMINATIM_USER_AGENT ||
    "VanigaValagamStorefront/1.0 (https://vanigavalagam.com)";
  const email = process.env.NOMINATIM_EMAIL || "";

  const url = new URL(`${baseUrl}/search`);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("q", queryText);
  if (countryCode && /^[a-zA-Z]{2}$/.test(countryCode.trim())) {
    url.searchParams.set("countrycodes", countryCode.trim().toLowerCase());
  }
  if (email) {
    url.searchParams.set("email", email);
  }

  for (let attempt = 0; attempt <= 1; attempt++) {
    const now = Date.now();
    if (runtime.rateLimitedUntil > now) {
      return { ok: false, code: "RATE_LIMITED", coordinatesUnavailable: true };
    }

    const waitMs = Math.max(0, runtime.lastUpstreamAt + NOMINATIM_MIN_INTERVAL_MS - now);
    if (waitMs > 0) {
      await sleep(waitMs);
    }

    runtime.lastUpstreamAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const res = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": userAgent,
        },
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timer);

      if (res.status === 429) {
        const retryHeader = Number(res.headers.get("retry-after") || 0);
        const backoffMs = retryHeader > 0 ? retryHeader * 1000 : 4000;
        runtime.rateLimitedUntil = Date.now() + backoffMs;
        return { ok: false, code: "RATE_LIMITED", coordinatesUnavailable: true };
      }

      if (!res.ok) {
        if (res.status >= 500 && attempt < 1) {
          await sleep(500);
          continue;
        }
        return { ok: false, code: "GEOCODE_FAILED", coordinatesUnavailable: true };
      }

      const data = await res.json();
      const first = Array.isArray(data) ? data[0] : null;
      const lat = Number(first?.lat);
      const lng = Number(first?.lon);
      if (!first || !isValidCoordinates(lat, lng)) {
        return { ok: false, code: "COORDINATES_NOT_FOUND", coordinatesUnavailable: true };
      }

      return {
        ok: true,
        provider: "nominatim",
        coordinates: {
          lat: Math.round(lat * 1000000) / 1000000,
          lng: Math.round(lng * 1000000) / 1000000,
        },
        displayName: first.display_name || queryText,
      };
    } catch {
      clearTimeout(timer);
      if (attempt < 1) {
        await sleep(400);
        continue;
      }
      return { ok: false, code: "GEOCODE_TIMEOUT", coordinatesUnavailable: true };
    }
  }

  return { ok: false, code: "GEOCODE_FAILED", coordinatesUnavailable: true };
}

export async function forwardGeocodeBranchAddress(branch) {
  if (!branch || typeof branch !== "object") {
    return { ok: false, code: "INVALID_ADDRESS", coordinatesUnavailable: true };
  }

  const providerName = (process.env.GEOCODE_PROVIDER || "nominatim").toLowerCase();
  if (providerName !== "nominatim") {
    return { ok: false, code: "PROVIDER_DISABLED", coordinatesUnavailable: true };
  }

  const fullParts = [
    branch.addressLine1,
    branch.city,
    branch.state,
    branch.postalCode,
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  const areaParts = [branch.city, branch.state, branch.postalCode]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  const queries = [];
  if (fullParts.length >= 2) queries.push(fullParts.join(", "));
  const areaQuery = areaParts.join(", ");
  if (areaParts.length >= 1 && areaQuery !== queries[0]) queries.push(areaQuery);

  if (queries.length === 0) {
    return { ok: false, code: "INSUFFICIENT_ADDRESS", coordinatesUnavailable: true };
  }

  const cacheKey = `forward:${providerName}:${(branch.country || "IN").toUpperCase()}:${queries[0].toLowerCase()}`;
  const cached = getCachedEntry(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  if (runtime.inFlight.has(cacheKey)) {
    return runtime.inFlight.get(cacheKey);
  }

  const promise = enqueueUpstream(async () => {
    for (const q of queries) {
      const result = await searchNominatimAddress(q, branch.country || "IN");
      if (result.ok) {
        return result;
      }
      if (result.code === "RATE_LIMITED" || result.code === "GEOCODE_TIMEOUT") {
        return result;
      }
    }
    return { ok: false, code: "COORDINATES_NOT_FOUND", coordinatesUnavailable: true };
  })
    .then((result) => {
      if (result.ok) {
        setCachedEntry(cacheKey, result, CACHE_TTL_MS);
      } else if (result.code === "COORDINATES_NOT_FOUND") {
        setCachedEntry(cacheKey, result, 15 * 60 * 1000);
      }
      return result;
    })
    .finally(() => {
      runtime.inFlight.delete(cacheKey);
    });

  runtime.inFlight.set(cacheKey, promise);
  return promise;
}

export async function reverseGeocodeCoordinates(lat, lng) {
  if (!isValidCoordinates(lat, lng)) {
    return { ok: false, status: 400, code: "INVALID_COORDINATES", addressUnavailable: true };
  }

  const providerName = (process.env.GEOCODE_PROVIDER || "nominatim").toLowerCase();
  const provider = PROVIDERS[providerName];
  if (!provider) {
    return { ok: false, status: 501, code: "PROVIDER_DISABLED", addressUnavailable: true };
  }

  const cacheKey = `${providerName}:${getCoordinateCacheKey(lat, lng, 3)}`;
  const cached = getCachedEntry(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  if (runtime.inFlight.has(cacheKey)) {
    return runtime.inFlight.get(cacheKey);
  }

  const promise = enqueueUpstream(() => provider(Number(lat), Number(lng)))
    .then((result) => {
      if (result.ok) {
        setCachedEntry(cacheKey, result);
      }
      return result;
    })
    .finally(() => {
      runtime.inFlight.delete(cacheKey);
    });

  runtime.inFlight.set(cacheKey, promise);
  return promise;
}

export function __resetGeocodeCacheForTests() {
  runtime.cache.clear();
  runtime.inFlight.clear();
  runtime.lastUpstreamAt = 0;
  runtime.rateLimitedUntil = 0;
}
