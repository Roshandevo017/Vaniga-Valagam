import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getActiveSubscriptionForBusiness } from "@/lib/subscription/service";
import { hasFeatureInList, ONLINE_SHOP_FEATURE_CODE } from "@/lib/shop/entitlement";
import {
  normalizeOnlineShopSpecs,
  validateOnlineShopSpecsPayload,
} from "@/lib/shop/specs";

function parseJsonSafe(raw) {
  if (!raw || typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function GET(_request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { businessId } = await context.params;
    const [shopRes, sub] = await Promise.all([
      executeAdminGraphql(
        `query AdminBusinessShopSpecs($businessId: UUID!) {
          businesses(where: { id: { eq: $businessId } }, limit: 1) { id name status }
          onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
            id shopName slug isEnabled isPublished deliveryConfigJson updatedAt
          }
        }`,
        { businessId }
      ),
      getActiveSubscriptionForBusiness(businessId).catch(() => null),
    ]);

    const business = shopRes?.businesses?.[0];
    if (!business) {
      return apiError("NOT_FOUND", "Business not found.", 404);
    }

    const shop = shopRes?.onlineShops?.[0] || null;
    const config = parseJsonSafe(shop?.deliveryConfigJson);
    const planFeatures = sub?.features || [];
    const specs = normalizeOnlineShopSpecs(config?.superAdminSpecs, planFeatures);

    return apiSuccess({
      hasStore: Boolean(shop),
      storeSummary: shop
        ? {
            id: shop.id,
            shopName: shop.shopName,
            slug: shop.slug,
            isEnabled: shop.isEnabled,
            isPublished: shop.isPublished,
            updatedAt: shop.updatedAt,
          }
        : null,
      subscription: sub
        ? {
            planCode: sub.planCode,
            status: sub.status,
            isActive: sub.isActive,
            hasOnlineShopFeature: hasFeatureInList(planFeatures, ONLINE_SHOP_FEATURE_CODE),
            features: planFeatures,
          }
        : null,
      specs,
    });
  } catch (err) {
    console.error("GET /api/v1/admin/businesses/[businessId]/shop-specs failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load online shop specifications.", 500);
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateOnlineShopSpecsPayload(body?.specs ?? body);
  if (!validation.ok) {
    return apiError("VALIDATION_ERROR", validation.error, 422);
  }

  try {
    const { businessId } = await context.params;
    const [shopRes, sub] = await Promise.all([
      executeAdminGraphql(
        `query AdminBusinessShopForSpecs($businessId: UUID!) {
          onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
            id deliveryConfigJson
          }
        }`,
        { businessId }
      ),
      getActiveSubscriptionForBusiness(businessId).catch(() => null),
    ]);

    const shop = shopRes?.onlineShops?.[0];
    if (!shop) {
      return apiError(
        "STORE_NOT_CREATED",
        "This business has not created an Online Shop yet.",
        409
      );
    }

    const existingConfig = parseJsonSafe(shop.deliveryConfigJson);
    const nextConfig = {
      ...existingConfig,
      superAdminSpecs: validation.data,
    };

    await executeAdminGraphql(
      `mutation UpdateAdminBusinessShopSpecs(
        $id: UUID!,
        $businessId: UUID!,
        $deliveryConfigJson: String!,
        $actorUserId: UUID!,
        $summary: String!
      ) @transaction {
        onlineShop_updateMany(
          where: { id: { eq: $id }, businessId: { eq: $businessId } },
          data: { deliveryConfigJson: $deliveryConfigJson, updatedAt_expr: "request.time" }
        )
        platformAuditLog_insert(data: {
          actorUserId: $actorUserId,
          action: "ONLINE_SHOP_SPECS_UPDATED",
          targetType: "ONLINE_SHOP",
          targetId: $id,
          summary: $summary
        })
      }`,
      {
        id: shop.id,
        businessId,
        deliveryConfigJson: JSON.stringify(nextConfig),
        actorUserId: session.user.id,
        summary: `Updated Online Shop specifications for business ${businessId}`,
      }
    );

    const effectiveSpecs = normalizeOnlineShopSpecs(validation.data, sub?.features || []);
    return apiSuccess({ specs: effectiveSpecs });
  } catch (err) {
    console.error("PATCH /api/v1/admin/businesses/[businessId]/shop-specs failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save online shop specifications.", 500);
  }
}
