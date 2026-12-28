import path from "node:path";
import { NextResponse } from "next/server";
import { USER_ROLES } from "@/lib/auth/rbac";
import { apiError, getServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getOnlineShopEntitlement } from "@/lib/shop/entitlement";
import {
  getSupportAttachmentStorage,
  isInternalOnlySupportAttachment,
  isValidAttachmentSegments,
} from "@/lib/support/attachmentStorage";

const ALLOWED_PUBLIC_IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export async function GET(_request, context) {
  const { businessId, fileName } = await context.params;
  if (!isValidAttachmentSegments(businessId, fileName)) {
    return apiError("BAD_REQUEST", "Invalid media path.", 400);
  }

  const ext = path.extname(fileName).replace(/^\./, "").toLowerCase();
  if (!ALLOWED_PUBLIC_IMAGE_EXTS.has(ext)) {
    return apiError("FORBIDDEN", "Only image assets are publicly accessible.", 403);
  }

  const mediaUrl = `/api/v1/public/shop/media/${businessId}/${fileName}`;
  const session = await getServerSession().catch(() => null);
  const isSuperAdmin = Boolean(
    session?.authenticated &&
      (session.user?.role === USER_ROLES.SUPER_ADMIN || session.hasSuperAdminAccess)
  );
  const isPlatformMedia =
    businessId === "00000000-0000-0000-0000-000000000000" &&
    Boolean(session?.authenticated);
  const isBusinessAdmin = Boolean(
    session?.authenticated && session.business?.id === businessId
  );

  if (isBusinessAdmin && !isSuperAdmin) {
    try {
      const isInternalOnly = await isInternalOnlySupportAttachment(
        businessId,
        fileName
      );
      if (isInternalOnly) {
        return apiError(
          "FORBIDDEN",
          "You do not have permission to access this media.",
          403
        );
      }
    } catch (err) {
      console.error("VerifyInternalAttachment failed:", err);
      return apiError("INTERNAL_ERROR", "Unable to verify media access.", 500);
    }
  }

  if (!isBusinessAdmin && !isSuperAdmin && !isPlatformMedia) {
    let shopRes;
    try {
      shopRes = await executeAdminGraphql(
        `query VerifyPublicBannerMedia($businessId: UUID!) {
          onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
            isEnabled
            isPublished
            logoUrl
            bannerUrl
            deliveryConfigJson
            business {
              id
              isActive
              logoUrl
            }
          }
        }`,
        { businessId }
      );
    } catch (err) {
      console.error("VerifyPublicBannerMedia failed:", err);
      return apiError("INTERNAL_ERROR", "Unable to verify media access.", 500);
    }

    const shop = shopRes?.onlineShops?.[0];
    if (!shop || !shop.isEnabled || !shop.isPublished || !shop.business?.isActive) {
      return apiError("NOT_FOUND", "Media not found.", 404);
    }

    let entitlement;
    try {
      entitlement = await getOnlineShopEntitlement(businessId);
    } catch (err) {
      console.error("VerifyPublicMedia entitlement check failed:", err);
      return apiError("INTERNAL_ERROR", "Unable to verify media access.", 500);
    }
    if (!entitlement?.allowed) {
      return apiError("NOT_FOUND", "Media not found.", 404);
    }

    let isReferenced =
      shop.logoUrl === mediaUrl ||
      shop.bannerUrl === mediaUrl ||
      shop.business?.logoUrl === mediaUrl;

    let storeProductsMap = {};
    if (!isReferenced && shop.deliveryConfigJson) {
      try {
        const cfg = JSON.parse(shop.deliveryConfigJson);
        const banners = Array.isArray(cfg?.storeBanners) ? cfg.storeBanners : [];
        const categories =
          cfg?.storeCategories && typeof cfg.storeCategories === "object"
            ? Object.values(cfg.storeCategories)
            : [];
        storeProductsMap =
          cfg?.storeProducts && typeof cfg.storeProducts === "object"
            ? cfg.storeProducts
            : {};
        const storeProducts = Object.values(storeProductsMap);
        const publishedBranding = cfg?.designConfig?.published?.branding || {};
        const seoConfig = cfg?.seoConfig || {};

        isReferenced =
          publishedBranding.logoUrl === mediaUrl ||
          publishedBranding.faviconUrl === mediaUrl ||
          seoConfig.ogImageUrl === mediaUrl ||
          banners.some(
            (b) => b?.desktopImageUrl === mediaUrl || b?.mobileImageUrl === mediaUrl
          ) ||
          categories.some((c) => c?.imageUrl === mediaUrl) ||
          storeProducts.some(
            (p) => Array.isArray(p?.galleryImages) && p.galleryImages.includes(mediaUrl)
          );
      } catch {
        isReferenced = false;
      }
    }
    if (!isReferenced) {
      try {
        const prodRef = await executeAdminGraphql(
          `query VerifyPublicProductImage($businessId: UUID!, $mediaUrl: String!) {
            products(
              where: {
                _and: [
                  { businessId: { eq: $businessId } }
                  { imageUrl: { eq: $mediaUrl } }
                  { isActive: { eq: true } }
                  { isPublished: { eq: true } }
                ]
              }
              limit: 20
            ) {
              id
            }
          }`,
          { businessId, mediaUrl }
        );
        isReferenced = (prodRef?.products || []).some(
          (p) => storeProductsMap?.[p.id]?.onlineVisibility !== "HIDDEN"
        );
      } catch {
        isReferenced = false;
      }
    }
    if (!isReferenced) {
      return apiError("NOT_FOUND", "Media not found.", 404);
    }
  }

  try {
    const storage = getSupportAttachmentStorage();
    const file = await storage.read({ businessId, fileName });
    return new NextResponse(file.data, {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (err) {
    if (err?.code === "ENOENT") {
      return apiError("NOT_FOUND", "Media not found.", 404);
    }
    console.error("GET /api/v1/public/shop/media failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load media.", 500);
  }
}
