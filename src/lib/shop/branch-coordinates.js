import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { forwardGeocodeBranchAddress } from "@/lib/shop/geocode";
import { isValidCoordinates, normalizeBranchCoordinates } from "@/lib/shop/location";

function parseConfigSafe(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function revalidateStorefrontSlug(slug) {
  if (!slug) return;
  try {
    const { revalidatePath } = require("next/cache");
    revalidatePath(`/shop/${slug}`, "layout");
    revalidatePath("/storefront-host", "layout");
  } catch {
    // No-op outside Next.js server request context (e.g., tests or scripts)
  }
}

export async function getBranchCoordinatesMapForBusiness(businessId) {
  if (!businessId) return { shopId: null, slug: null, config: {}, map: {} };
  try {
    const res = await executeAdminGraphql(
      `query GetShopBranchCoordinates($businessId: UUID!) {
        onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
          id
          slug
          deliveryConfigJson
        }
      }`,
      { businessId }
    );
    const shop = res?.onlineShops?.[0];
    if (!shop) return { shopId: null, slug: null, config: {}, map: {} };
    const config = parseConfigSafe(shop.deliveryConfigJson);
    const rawMap =
      config.branchCoordinates && typeof config.branchCoordinates === "object"
        ? config.branchCoordinates
        : {};
    const map = {};
    for (const [branchId, val] of Object.entries(rawMap)) {
      const normalized = normalizeBranchCoordinates(val);
      if (normalized) {
        map[branchId] = normalized;
      }
    }
    return { shopId: shop.id, slug: shop.slug, config, map };
  } catch {
    return { shopId: null, slug: null, config: {}, map: {} };
  }
}

export async function persistBranchCoordinatesMap(shopId, existingConfig, nextMap, slug = null) {
  if (!shopId) return false;
  try {
    await executeAdminGraphql(
      `mutation SaveShopBranchCoordinates(
        $id: UUID!,
        $deliveryConfigJson: String!,
        $updatedAt: Timestamp!
      ) {
        onlineShop_update(
          id: $id
          data: {
            deliveryConfigJson: $deliveryConfigJson
            updatedAt: $updatedAt
          }
        )
      }`,
      {
        id: shopId,
        deliveryConfigJson: JSON.stringify({
          ...(existingConfig && typeof existingConfig === "object" ? existingConfig : {}),
          branchCoordinates: nextMap,
        }),
        updatedAt: new Date().toISOString(),
      }
    );
    revalidateStorefrontSlug(slug);
    return true;
  } catch (err) {
    console.warn("Unable to persist branch coordinates:", err?.message || err);
    return false;
  }
}

export async function syncBranchCoordinatesOnSave({
  businessId,
  branch,
  explicitCoordinates,
  hasExplicitField = false,
  addressChanged = false,
}) {
  if (!businessId || !branch?.id) return null;

  const { shopId, slug, config, map } = await getBranchCoordinatesMapForBusiness(businessId);
  const existingCoords = map[branch.id] || null;

  let resolved = existingCoords;
  let shouldPersist = false;

  if (hasExplicitField) {
    if (explicitCoordinates === null) {
      resolved = null;
      shouldPersist = Boolean(existingCoords);
    } else if (
      explicitCoordinates &&
      isValidCoordinates(explicitCoordinates.lat, explicitCoordinates.lng)
    ) {
      resolved = {
        lat: Math.round(Number(explicitCoordinates.lat) * 1000000) / 1000000,
        lng: Math.round(Number(explicitCoordinates.lng) * 1000000) / 1000000,
        source: "manual",
        updatedAt: new Date().toISOString(),
      };
      shouldPersist = true;
    }
  } else if (!existingCoords || addressChanged) {
    const geo = await forwardGeocodeBranchAddress(branch).catch(() => null);
    if (geo?.ok && isValidCoordinates(geo.coordinates?.lat, geo.coordinates?.lng)) {
      resolved = {
        lat: geo.coordinates.lat,
        lng: geo.coordinates.lng,
        source: geo.provider || "nominatim",
        updatedAt: new Date().toISOString(),
      };
      shouldPersist = true;
    }
  }

  if (shopId && shouldPersist) {
    const rawMap =
      config.branchCoordinates && typeof config.branchCoordinates === "object"
        ? { ...config.branchCoordinates }
        : {};
    if (resolved) {
      rawMap[branch.id] = resolved;
    } else {
      delete rawMap[branch.id];
    }
    await persistBranchCoordinatesMap(shopId, config, rawMap, slug);
  }

  return resolved ? { lat: resolved.lat, lng: resolved.lng } : null;
}

export function extractBranchCoordinateInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: true, hasExplicitField: false, explicitCoordinates: undefined, cleanBody: body };
  }
  const cleanBody = { ...body };
  const hasLat = Object.prototype.hasOwnProperty.call(body, "latitude");
  const hasLng = Object.prototype.hasOwnProperty.call(body, "longitude");
  const hasCoords = Object.prototype.hasOwnProperty.call(body, "coordinates");
  delete cleanBody.latitude;
  delete cleanBody.longitude;
  delete cleanBody.coordinates;

  if (!hasLat && !hasLng && !hasCoords) {
    return { valid: true, hasExplicitField: false, explicitCoordinates: undefined, cleanBody };
  }

  if (hasCoords) {
    if (body.coordinates === null) {
      return { valid: true, hasExplicitField: true, explicitCoordinates: null, cleanBody };
    }
    const lat = Number(body.coordinates?.lat ?? body.coordinates?.latitude);
    const lng = Number(body.coordinates?.lng ?? body.coordinates?.longitude);
    if (!isValidCoordinates(lat, lng)) {
      return { valid: false, message: "Enter valid latitude (-90 to 90) and longitude (-180 to 180).", cleanBody };
    }
    return { valid: true, hasExplicitField: true, explicitCoordinates: { lat, lng }, cleanBody };
  }

  const rawLat = body.latitude === null || body.latitude === undefined ? "" : String(body.latitude).trim();
  const rawLng = body.longitude === null || body.longitude === undefined ? "" : String(body.longitude).trim();

  if (!rawLat && !rawLng) {
    return { valid: true, hasExplicitField: true, explicitCoordinates: null, cleanBody };
  }
  if (!rawLat || !rawLng) {
    return { valid: false, message: "Provide both latitude and longitude, or leave both blank.", cleanBody };
  }
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!isValidCoordinates(lat, lng)) {
    return { valid: false, message: "Coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180) values.", cleanBody };
  }
  return { valid: true, hasExplicitField: true, explicitCoordinates: { lat, lng }, cleanBody };
}

export async function resolveMissingBranchCoordinates({
  shopId,
  shopSlug,
  existingConfig,
  branches = [],
  maxPerRequest = 25,
}) {
  const rawMap =
    existingConfig?.branchCoordinates && typeof existingConfig.branchCoordinates === "object"
      ? { ...existingConfig.branchCoordinates }
      : {};

  const missing = branches.filter(
    (b) =>
      b?.id &&
      !normalizeBranchCoordinates(rawMap[b.id]) &&
      (b.addressLine1 || b.city || b.postalCode)
  );

  if (missing.length === 0) {
    return rawMap;
  }

  // Allow enough time for Nominatim rate-limited (1.1s/req) geocoding across all branches (3+)
  const deadline = Date.now() + 15000;
  let updated = false;

  for (const branch of missing.slice(0, maxPerRequest)) {
    if (Date.now() >= deadline) break;
    const geo = await forwardGeocodeBranchAddress(branch).catch(() => null);
    if (geo?.ok && isValidCoordinates(geo.coordinates?.lat, geo.coordinates?.lng)) {
      rawMap[branch.id] = {
        lat: geo.coordinates.lat,
        lng: geo.coordinates.lng,
        source: geo.provider || "nominatim",
        updatedAt: new Date().toISOString(),
      };
      updated = true;
    }
  }

  if (updated && shopId) {
    await persistBranchCoordinatesMap(shopId, existingConfig, rawMap, shopSlug);
  }

  return rawMap;
}
