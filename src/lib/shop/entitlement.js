import { getActiveSubscriptionForBusiness } from "@/lib/subscription/service";

export const ONLINE_SHOP_FEATURE_CODE = "ONLINE_SHOP";

export const STORE_PUBLICATION_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "UNPUBLISHED",
];

export const RESERVED_SHOP_SLUGS = new Set([
  "api",
  "admin",
  "dashboard",
  "login",
  "register",
  "forgot-password",
  "reset-password",
  "shop",
  "cart",
  "checkout",
  "contact",
  "privacy-policy",
  "terms",
  "dataconnect-check",
]);

export const FULFILLMENT_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

export { VALID_FULFILLMENT_TRANSITIONS } from "./order-status";

export const RESERVATION_STATUSES = [
  "ACTIVE",
  "RELEASED",
  "CONSUMED",
  "EXPIRED",
];

export function hasFeatureInList(features = [], featureCode = ONLINE_SHOP_FEATURE_CODE) {
  const target = String(featureCode || "").trim().toUpperCase();
  if (!target || !Array.isArray(features)) return false;
  return features.some((f) => {
    const norm = String(f || "").trim().toUpperCase();
    return norm === target || norm.includes(target);
  });
}

/**
 * Server-side entitlement check for the Online Shop module.
 * Reads configured plan features from the business's active/trial subscription.
 */
export async function getOnlineShopEntitlement(businessId) {
  if (!businessId) {
    return { allowed: false, reason: "NO_BUSINESS", subscription: null };
  }
  const sub = await getActiveSubscriptionForBusiness(businessId);
  if (!sub || !sub.isActive) {
    return { allowed: false, reason: "SUBSCRIPTION_INACTIVE", subscription: sub };
  }
  const allowed = hasFeatureInList(sub.features, ONLINE_SHOP_FEATURE_CODE);
  return {
    allowed,
    reason: allowed ? null : "PLAN_ENTITLEMENT_REQUIRED",
    subscription: sub,
  };
}
