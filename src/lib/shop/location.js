/**
 * Business-scoped storefront location & Haversine distance utilities.
 * Note: Haversine computes straight-line ("as the crow flies") distance,
 * not road driving distance. UI labels must reflect this clearly.
 */

const EARTH_RADIUS_KM = 6371;

export function isValidCoordinates(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) {
    return false;
  }
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
    return false;
  }
  if (latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
    return false;
  }
  // Reject (0, 0) null-island placeholder coordinates
  if (latNum === 0 && lngNum === 0) {
    return false;
  }
  return true;
}

export function calculateHaversineKm(lat1, lng1, lat2, lng2) {
  if (!isValidCoordinates(lat1, lng1) || !isValidCoordinates(lat2, lng2)) {
    return null;
  }
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const km = EARTH_RADIUS_KM * c;
  return Math.round(km * 100) / 100;
}

export function formatStraightLineDistance(distanceKm) {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm)) {
    return null;
  }
  if (distanceKm < 1) {
    const meters = Math.max(50, Math.round((distanceKm * 1000) / 10) * 10);
    return `~${meters} m straight-line`;
  }
  if (distanceKm < 10) {
    return `~${distanceKm.toFixed(1)} km straight-line`;
  }
  return `~${Math.round(distanceKm)} km straight-line`;
}

export function getBranchStorageKey(businessSlug) {
  const safeSlug = String(businessSlug || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "");
  return `vv-branch:${safeSlug || "default"}`;
}

export function getBranchManualKey(businessSlug) {
  const safeSlug = String(businessSlug || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "");
  return `vv-branch-manual:${safeSlug || "default"}`;
}

export function readBranchPreference(businessSlug) {
  if (typeof window === "undefined") return { branchId: null, isManual: false };
  try {
    const branchId = window.localStorage.getItem(getBranchStorageKey(businessSlug)) || null;
    const isManual = window.localStorage.getItem(getBranchManualKey(businessSlug)) === "1";
    return { branchId, isManual };
  } catch {
    return { branchId: null, isManual: false };
  }
}

export function writeBranchPreference(businessSlug, branchId, { manual = false } = {}) {
  if (typeof window === "undefined" || !branchId) return;
  try {
    window.localStorage.setItem(getBranchStorageKey(businessSlug), String(branchId));
    window.localStorage.setItem(getBranchManualKey(businessSlug), manual ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

export function clearBranchPreference(businessSlug) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(getBranchStorageKey(businessSlug));
    window.localStorage.removeItem(getBranchManualKey(businessSlug));
  } catch {
    // ignore
  }
}

export function resolveAutoBranchSelection({
  activeBranches = [],
  explicitUrlBranch = "",
  rememberedBranchId = null,
  isManualSelection = false,
  explicitRefresh = false,
  userCoords = null,
  mainBranchId = null,
}) {
  const list = (Array.isArray(activeBranches) ? activeBranches : []).filter(
    (b) => b && b.isActive !== false
  );
  if (!list.length) {
    return { branchId: null, reason: "no_branches", isManual: false };
  }

  if (explicitUrlBranch && !explicitRefresh) {
    const norm = String(explicitUrlBranch).trim().toLowerCase();
    const matched = list.find(
      (b) =>
        String(b.id || "").toLowerCase() === norm ||
        String(b.code || "").trim().toLowerCase() === norm
    );
    if (matched) {
      return { branchId: matched.id, reason: "explicit_url", isManual: true };
    }
  }

  if (isManualSelection && !explicitRefresh && rememberedBranchId) {
    const manualMatch = list.find((b) => b.id === rememberedBranchId);
    if (manualMatch) {
      return { branchId: manualMatch.id, reason: "manual_selection", isManual: true };
    }
  }

  if (userCoords && isValidCoordinates(userCoords.lat, userCoords.lng)) {
    const { nearestBranchId } = sortBranchesWithDistance(list, userCoords, mainBranchId);
    if (nearestBranchId) {
      return {
        branchId: nearestBranchId,
        reason: explicitRefresh ? "explicit_location_refresh" : "nearest_gps",
        isManual: false,
      };
    }
  }

  if (rememberedBranchId) {
    const rememberedMatch = list.find((b) => b.id === rememberedBranchId);
    if (rememberedMatch) {
      return { branchId: rememberedMatch.id, reason: "remembered", isManual: isManualSelection };
    }
  }

  const mainMatch =
    (mainBranchId && list.find((b) => b.id === mainBranchId)) ||
    list.find((b) => b.isMainBranch) ||
    list[0];

  return { branchId: mainMatch?.id || null, reason: "fallback_main", isManual: false };
}

export function revalidateCartForBranch(cartItems = [], branchProducts = []) {
  const current = new Map((Array.isArray(branchProducts) ? branchProducts : []).map((p) => [p.id, p]));
  const items = (Array.isArray(cartItems) ? cartItems : []).map((item) => {
    const product = current.get(item.productId);
    const isBackorder = product?.availabilityMode === "ALLOW_BACKORDER";
    const stockCap = isBackorder ? 999 : Math.max(0, Number(product?.availableStock ?? 0));
    const maxOrderCap =
      Number(product?.maxOrderQuantity || 0) > 0 ? Number(product.maxOrderQuantity) : 999;
    const maxAllowed = Math.min(stockCap, maxOrderCap);
    const invalid = !product || !product.inStock || (!isBackorder && item.quantity > maxAllowed);

    return {
      ...item,
      invalid,
      inStock: Boolean(product?.inStock),
      availableStock: product ? Number(product.availableStock ?? 0) : 0,
      availabilityMode: product?.availabilityMode || item.availabilityMode || "TRACK_INVENTORY",
      maxOrderQuantity: product?.maxOrderQuantity ?? item.maxOrderQuantity ?? null,
      sellingPrice: product?.sellingPrice ?? item.sellingPrice,
    };
  });
  return {
    items,
    blocked: items.some((i) => i.invalid),
    invalidCount: items.filter((i) => i.invalid).length,
    subtotal: items.reduce((sum, i) => sum + Number(i.sellingPrice || 0) * Number(i.quantity || 0), 0),
  };
}

export function normalizeBranchCoordinates(raw) {
  if (!raw || typeof raw !== "object") return null;
  const lat = Number(raw.lat ?? raw.latitude);
  const lng = Number(raw.lng ?? raw.longitude);
  if (!isValidCoordinates(lat, lng)) return null;
  return { lat, lng };
}

export function sortBranchesWithDistance(branches = [], userCoords = null, mainBranchId = null) {
  const activeOnly = (Array.isArray(branches) ? branches : []).filter(
    (b) => b && b.isActive !== false
  );
  const hasUser = userCoords && isValidCoordinates(userCoords.lat, userCoords.lng);
  let minDistance = Infinity;
  let nearestId = null;

  const enriched = activeOnly.map((branch) => {
    const coords = normalizeBranchCoordinates(branch.coordinates);
    const distanceKm =
      hasUser && coords
        ? calculateHaversineKm(userCoords.lat, userCoords.lng, coords.lat, coords.lng)
        : null;

    if (distanceKm !== null && distanceKm < minDistance) {
      minDistance = distanceKm;
      nearestId = branch.id;
    }

    return {
      ...branch,
      coordinates: coords,
      isMainBranch: Boolean(branch.isMainBranch || (mainBranchId && branch.id === mainBranchId)),
      distanceKm,
      distanceLabel: formatStraightLineDistance(distanceKm),
    };
  });

  const withNearest = enriched.map((b) => ({
    ...b,
    isNearest: Boolean(nearestId && b.id === nearestId),
  }));

  withNearest.sort((a, b) => {
    if (a.distanceKm !== null && b.distanceKm !== null) {
      return a.distanceKm - b.distanceKm;
    }
    if (a.distanceKm !== null) return -1;
    if (b.distanceKm !== null) return 1;
    if (a.isMainBranch !== b.isMainBranch) return a.isMainBranch ? -1 : 1;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });

  return {
    branches: withNearest,
    nearestBranchId: nearestId,
  };
}

export function buildDirectionsUrl(branch) {
  const coords = normalizeBranchCoordinates(branch?.coordinates);
  if (coords) {
    return `https://www.openstreetmap.org/directions?to=${coords.lat}%2C${coords.lng}`;
  }
  const query = [branch?.name, branch?.addressLine1, branch?.city, branch?.state, branch?.postalCode]
    .filter(Boolean)
    .join(", ");
  if (!query) return null;
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`;
}

export const LOCATION_CACHE_KEY = "vv-user-location";
export const DEFAULT_LOCATION_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function isLocationCacheStale(entry, ttlMs = DEFAULT_LOCATION_TTL_MS, nowMs = Date.now()) {
  if (!entry || !Number.isFinite(entry.timestamp)) return true;
  return nowMs - entry.timestamp > ttlMs;
}

export function readCachedLocation(ttlMs = DEFAULT_LOCATION_TTL_MS) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCATION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isValidCoordinates(parsed?.lat, parsed?.lng)) {
      window.localStorage.removeItem(LOCATION_CACHE_KEY);
      return null;
    }
    const timestamp = Number(parsed.timestamp || 0);
    if (!Number.isFinite(timestamp) || timestamp <= 0) return null;
    const stale = isLocationCacheStale({ timestamp }, ttlMs);
    return {
      lat: Number(parsed.lat),
      lng: Number(parsed.lng),
      accuracy: Number.isFinite(Number(parsed.accuracy)) ? Number(parsed.accuracy) : null,
      timestamp,
      address: parsed.address || null,
      stale,
    };
  } catch {
    return null;
  }
}

export function writeCachedLocation({ lat, lng, accuracy = null, timestamp = Date.now(), address = null }) {
  if (typeof window === "undefined" || !isValidCoordinates(lat, lng)) return null;
  const record = {
    lat: Number(lat),
    lng: Number(lng),
    accuracy: Number.isFinite(Number(accuracy)) ? Math.round(Number(accuracy)) : null,
    timestamp: Number(timestamp) || Date.now(),
    address: address || null,
  };
  try {
    window.localStorage.setItem(LOCATION_CACHE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage quota errors
  }
  return record;
}

export function clearCachedLocation() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LOCATION_CACHE_KEY);
  } catch {
    // ignore
  }
}

const clientGeocodeInFlight = new Map();
const clientGeocodeCache = new Map();

export async function fetchReverseGeocode(lat, lng) {
  if (!isValidCoordinates(lat, lng)) {
    return { addressUnavailable: true, address: null };
  }
  const key = `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`;
  if (clientGeocodeCache.has(key)) {
    return clientGeocodeCache.get(key);
  }
  if (clientGeocodeInFlight.has(key)) {
    return clientGeocodeInFlight.get(key);
  }

  const promise = (async () => {
    try {
      const res = await fetch(
        `/api/v1/public/location/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        return { addressUnavailable: true, address: null };
      }
      const json = await res.json().catch(() => null);
      const data = json?.data || { addressUnavailable: true, address: null };
      if (!data.addressUnavailable && data.address) {
        clientGeocodeCache.set(key, data);
      }
      return data;
    } catch {
      return { addressUnavailable: true, address: null };
    } finally {
      clientGeocodeInFlight.delete(key);
    }
  })();

  clientGeocodeInFlight.set(key, promise);
  return promise;
}
