import { transitionOnlineOrder } from "./order-transition";
﻿import crypto from "node:crypto";
import { isValidEmail, isValidPhone, normalizeEmail, normalizePhone } from "@/lib/auth/config";
import { USER_ROLES } from "@/lib/auth/rbac";
import { resolveEffectiveBranchScope } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { emitBusinessNotifications } from "@/lib/notifications/service";
import {
  DEFAULT_STORE_DESIGN,
  mergeStoreDesign,
  validateStoreDesignPayload,
} from "@/lib/business-theme/config";
import {
  getOnlineShopEntitlement,
  RESERVED_SHOP_SLUGS,
  STORE_PUBLICATION_STATUSES,
} from "@/lib/shop/entitlement";
import {
  normalizeStorePages,
  validateStorePagePayload,
} from "@/lib/shop/pages";
import {
  normalizeCarouselSettings,
  normalizeStoreBanners,
  validateBannerPayload,
} from "@/lib/shop/banners";
import {
  createCategoryForBusiness,
  findCategoryByName,
  getCategoryById,
  listCategoriesForBusiness,
  updateCategoryById,
} from "@/lib/product/service";
import {
  mergeCategoriesWithStorefrontMeta,
  normalizeCategoryMetadataMap,
  validateStorefrontCategoryPayload,
} from "@/lib/shop/categories";
import {
  mergeProductWithStorefrontMeta,
  normalizeStoreProductMetaMap,
  validateStorefrontProductPayload,
} from "@/lib/shop/products";
import {
  reconcileStorefrontReservations,
} from "@/lib/shop/inventory";
import {
  normalizeStoreSeo,
  validateStoreSeoPayload,
} from "@/lib/shop/seo";
import {
  normalizeShippingConfig,
  validateShippingConfigPayload,
} from "@/lib/shop/shipping";
import {
  generateMockTransactionReference,
  normalizePaymentConfig,
  PAYMENT_STATUS_OPTIONS,
  REFUND_STATUS_OPTIONS,
  validatePaymentConfigPayload,
} from "@/lib/shop/payments";
import {
  normalizeCouponRedemptions,
  normalizeStoreCoupons,
  validateCouponPayload,
} from "@/lib/shop/coupons";
import {
  normalizeStoreOffers,
  validateOfferPayload,
} from "@/lib/shop/offers";
import {
  normalizeNotificationConfig,
  renderNotificationTemplate,
  simulateChannelDispatch,
  validateNotificationConfigPayload,
} from "@/lib/shop/notifications";
import {
  ENQUIRY_STATUSES,
  normalizeStoreEnquiries,
  validateEnquiryCreatePayload,
} from "@/lib/shop/enquiries";
import { normalizeOnlineShopSpecs } from "@/lib/shop/specs";
import { revalidateStorefrontSlug } from "@/lib/shop/branch-coordinates";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const Q_SHOP_OVERVIEW = `
  query GetOnlineShopOverview($businessId: UUID!) {
    onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
      id
      businessId
      fulfillmentBranchId
      isEnabled
      isPublished
      shopName
      slug
      logoUrl
      bannerUrl
      deliveryConfigJson
      createdAt
      updatedAt
    }
    businesses(where: { id: { eq: $businessId } }, limit: 1) {
      id
      name
      slug
      description
      logoUrl
      email
      phone
      addressLine1
      city
      state
      postalCode
      country
      timezone
      currency
      operatingHours
      status
      isActive
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      phone
      email
      addressLine1
      city
      state
      postalCode
      country
      operatingHours
      isActive
    }
    products(where: { businessId: { eq: $businessId } }) {
      id
      name
      sku
      description
      sellingPrice
      taxRate
      taxInclusive
      hsnCode
      unit
      productType
      variantsJson
      imageUrl
      categoryId
      isActive
      isPublished
      publishedAt
      category {
        id
        name
      }
    }
    productCategories(where: { businessId: { eq: $businessId } }) {
      id
      name
      isActive
    }
    inventoryItems(where: { businessId: { eq: $businessId } }) {
      branchId
      productId
      quantityOnHand
      reservedQuantity
    }
    saleOrders(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { transactionType: { eq: "ONLINE_SHOP" } }
        ]
      }
    ) {
      id
      branchId
      saleNumber
      invoiceNumber
      customerName
      customerPhone
      customerEmail
      status
      paymentStatus
      fulfillmentStatus
      totalAmount
      paidAmount
      shippingAddressJson
      soldAt
      createdAt
    }
  }
`;

export function getShopPermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const canManageSettings = perms.includes("*") || perms.includes("store:settings:manage");
  const canManageCatalog =
    perms.includes("*") || perms.includes("store:products:publish");
  const canManageOrders =
    perms.includes("*") || perms.includes("store:orders:manage");
  const canRead =
    canManageSettings || canManageCatalog || canManageOrders || perms.some(p => p.startsWith("store:")) || perms.includes("products:read");
  return {
    canRead,
    canViewReports: perms.includes("*") || perms.includes("reports:read"),
    canReadCustomers: perms.includes("*") || perms.includes("crm:read"),
    canManageReviews: perms.includes("*") || perms.includes("store:reviews:manage"),
    canManageCategories: perms.includes("*") || perms.includes("store:categories:manage"),
    canManageOffers: perms.includes("*") || perms.includes("store:offers:manage"),
    canManagePayments: perms.includes("*") || perms.includes("store:payments:manage"),
    canApproveRefunds: perms.includes("*") || perms.includes("store:refunds:approve"),
    canManageSettings,
    canManageCatalog,
    canManageOrders,
  };
}

const DEFAULT_DELIVERY_CONFIG = {
  deliveryFee: 0,
  freeDeliveryAbove: null,
  minOrderAmount: 0,
  estimatedDeliveryText: "2-4 business days",
};

function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function cleanOptionalText(value, maxLen) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function isValidMediaUrl(value) {
  if (!value) return true;
  if (value.startsWith("/")) return !value.startsWith("//");
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function resolvePublicationStatus(rawShop, parsedConfig) {
  const configured = String(parsedConfig?.publicationStatus || "")
    .trim()
    .toUpperCase();
  if (rawShop?.isEnabled && rawShop?.isPublished) {
    return "PUBLISHED";
  }
  if (STORE_PUBLICATION_STATUSES.includes(configured) && configured !== "PUBLISHED") {
    return configured;
  }
  if (rawShop?.id && configured === "PUBLISHED" && (!rawShop.isEnabled || !rawShop.isPublished)) {
    return "UNPUBLISHED";
  }
  return "DRAFT";
}

function normalizeShopRecord(rawShop, business) {
  if (!rawShop) return null;
  const parsed = parseJsonSafe(rawShop.deliveryConfigJson, {});
  const deliveryConfig = {
    deliveryFee: Number(parsed?.deliveryFee ?? DEFAULT_DELIVERY_CONFIG.deliveryFee) || 0,
    freeDeliveryAbove:
      parsed?.freeDeliveryAbove !== null &&
      parsed?.freeDeliveryAbove !== undefined &&
      parsed?.freeDeliveryAbove !== ""
        ? Number(parsed.freeDeliveryAbove)
        : null,
    minOrderAmount: Number(parsed?.minOrderAmount ?? DEFAULT_DELIVERY_CONFIG.minOrderAmount) || 0,
    estimatedDeliveryText:
      String(parsed?.estimatedDeliveryText || DEFAULT_DELIVERY_CONFIG.estimatedDeliveryText).trim() ||
      DEFAULT_DELIVERY_CONFIG.estimatedDeliveryText,
  };
  const publicationStatus = resolvePublicationStatus(rawShop, parsed);
  const baseDesign = mergeStoreDesign(DEFAULT_STORE_DESIGN, {
    branding: {
      logoUrl: rawShop.logoUrl || business?.logoUrl || "",
    },
  });
  const storedDesign = parsed?.designConfig || {};
  const publishedDesign = storedDesign.published
    ? mergeStoreDesign(baseDesign, storedDesign.published)
    : baseDesign;
  const draftDesign = storedDesign.draft
    ? mergeStoreDesign(baseDesign, storedDesign.draft)
    : publishedDesign;

  return {
    ...rawShop,
    tagline: parsed?.tagline ?? "",
    description: parsed?.description ?? business?.description ?? "",
    contactEmail: parsed?.contactEmail ?? business?.email ?? "",
    contactPhone: parsed?.contactPhone ?? business?.phone ?? "",
    publicationStatus,
    storeUrl: rawShop.slug ? `/shop/${rawShop.slug}` : null,
    deliveryConfig,
    designConfig: {
      draft: draftDesign,
      published: publishedDesign,
      hasUnpublishedChanges: Boolean(storedDesign.hasUnpublishedChanges),
      lastPublishedAt: storedDesign.lastPublishedAt || null,
    },
    pages: normalizeStorePages(parsed?.storePages, rawShop.slug),
    banners: normalizeStoreBanners(parsed?.storeBanners),
    carouselSettings: normalizeCarouselSettings(parsed?.bannerCarousel),
    seoConfig: normalizeStoreSeo(parsed?.seoConfig),
    shippingConfig: normalizeShippingConfig(parsed, rawShop.fulfillmentBranchId),
    paymentConfig: normalizePaymentConfig(parsed?.paymentConfig),
    specs: normalizeOnlineShopSpecs(parsed?.superAdminSpecs),
  };
}

export async function getShopOverviewForBusiness(businessId) {
  const [entitlement, data] = await Promise.all([
    getOnlineShopEntitlement(businessId),
    executeAdminGraphql(Q_SHOP_OVERVIEW, { businessId }),
  ]);

  const rawShop = data?.onlineShops?.[0] || null;
  const business = data?.businesses?.[0] || null;
  const shop = normalizeShopRecord(rawShop, business);
  const branches = (data?.branches || []).filter((b) => b.isActive !== false);
  const fulfillmentBranchId = shop?.fulfillmentBranchId || branches[0]?.id || null;

  const stockMap = new Map();
  for (const inv of data?.inventoryItems || []) {
    if (fulfillmentBranchId && inv.branchId !== fulfillmentBranchId) continue;
    const avail = Math.max(
      0,
      Number(inv.quantityOnHand || 0) - Number(inv.reservedQuantity || 0)
    );
    stockMap.set(inv.productId, avail);
  }

  const parsedShopConfig = parseJsonSafe(rawShop?.deliveryConfigJson, {});
  const storeProductMetaMap = normalizeStoreProductMetaMap(parsedShopConfig?.storeProducts);
  const products = (data?.products || []).map((p) =>
    mergeProductWithStorefrontMeta(
      p,
      stockMap.get(p.id) ?? 0,
      storeProductMetaMap[p.id] || null
    )
  );
  const categories = (data?.productCategories || [])
    .filter((c) => c.isActive !== false)
    .sort((a, b) => a.name.localeCompare(b.name));

  const orders = [...(data?.saleOrders || [])]
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
    .map((o) => ({
      ...o,
      fulfillmentStatus: o.fulfillmentStatus || "PENDING",
    }));

  return {
    entitlement,
    shop,
    business,
    branches,
    categories,
    products,
    orders,
  };
}

export async function upsertOnlineShopSettings(session, body) {
  const businessId = session.business.id;
  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const fieldErrors = {};
  const shopName = String(body?.shopName || "").trim();
  const slug = String(body?.slug || "")
    .trim()
    .toLowerCase();
  if (shopName.length < 2 || shopName.length > 140) {
    fieldErrors.shopName = "Store name must be between 2 and 140 characters.";
  }
  if (slug.length < 3 || slug.length > 80 || !SLUG_REGEX.test(slug)) {
    fieldErrors.slug = "Store URL slug must be 3-80 lowercase letters, numbers, or hyphens.";
  } else if (RESERVED_SHOP_SLUGS.has(slug)) {
    fieldErrors.slug = `"${slug}" is a reserved route. Choose a different store URL slug.`;
  }

  const tagline = cleanOptionalText(body?.tagline, 140) || "";
  const description = cleanOptionalText(body?.description, 500) || "";
  const logoUrl = cleanOptionalText(body?.logoUrl, 500);
  const bannerUrl = cleanOptionalText(body?.bannerUrl, 500);

  if (logoUrl && !isValidMediaUrl(logoUrl)) {
    fieldErrors.logoUrl = "Logo URL must start with http://, https://, or /.";
  }
  if (bannerUrl && !isValidMediaUrl(bannerUrl)) {
    fieldErrors.bannerUrl = "Banner URL must start with http://, https://, or /.";
  }

  const rawContactEmail = cleanOptionalText(body?.contactEmail, 255);
  const contactEmail = rawContactEmail ? normalizeEmail(rawContactEmail) : "";
  if (contactEmail && !isValidEmail(contactEmail)) {
    fieldErrors.contactEmail = "Enter a valid store contact email address.";
  }

  const rawContactPhone = cleanOptionalText(body?.contactPhone, 30);
  const contactPhone = rawContactPhone ? normalizePhone(rawContactPhone) : "";
  if (contactPhone && !isValidPhone(contactPhone)) {
    fieldErrors.contactPhone = "Enter a valid E.164 phone number (e.g. +919840012345).";
  }

  const hasAddressOrHoursUpdate =
    body &&
    ["addressLine1", "city", "state", "postalCode", "country", "operatingHours"].some((k) =>
      Object.prototype.hasOwnProperty.call(body, k)
    );
  const addressLine1 = cleanOptionalText(body?.addressLine1, 255);
  const city = cleanOptionalText(body?.city, 100);
  const state = cleanOptionalText(body?.state, 100);
  const postalCode = cleanOptionalText(body?.postalCode, 20);
  const country = body?.country ? String(body.country).trim().toUpperCase() : "IN";
  const operatingHours = cleanOptionalText(body?.operatingHours, 120);

  if (hasAddressOrHoursUpdate && !/^[A-Z]{2}$/.test(country)) {
    fieldErrors.country = "Country must be a 2-letter ISO code (e.g. IN).";
  }

  const rawDelivery = body?.deliveryConfig || {};
  const deliveryFee = Number(rawDelivery.deliveryFee ?? 0);
  const minOrderAmount = Number(rawDelivery.minOrderAmount ?? 0);
  const rawFreeAbove = rawDelivery.freeDeliveryAbove;
  const freeDeliveryAbove =
    rawFreeAbove !== null && rawFreeAbove !== undefined && rawFreeAbove !== ""
      ? Number(rawFreeAbove)
      : null;
  const estimatedDeliveryText =
    cleanOptionalText(rawDelivery.estimatedDeliveryText, 120) ||
    DEFAULT_DELIVERY_CONFIG.estimatedDeliveryText;

  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
    fieldErrors.deliveryFee = "Delivery fee must be 0 or greater.";
  }
  if (!Number.isFinite(minOrderAmount) || minOrderAmount < 0) {
    fieldErrors.minOrderAmount = "Minimum order amount must be 0 or greater.";
  }
  if (freeDeliveryAbove !== null && (!Number.isFinite(freeDeliveryAbove) || freeDeliveryAbove < 0)) {
    fieldErrors.freeDeliveryAbove = "Free delivery threshold must be 0 or greater.";
  }

  // Parse and validate requested branch ID upfront
  const requestedBranchId = body?.fulfillmentBranchId
    ? String(body.fulfillmentBranchId).trim()
    : null;
  if (requestedBranchId && !isValidUuid(requestedBranchId)) {
    fieldErrors.fulfillmentBranchId = "Invalid fulfillment branch identifier.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  // Fetch existing shop (with fulfillmentBranchId), slug conflict check, and all branches in one query
  const existingData = await executeAdminGraphql(
    `query CheckShopAndSlug($businessId: UUID!, $slug: String!) {
      byBiz: onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) { id fulfillmentBranchId deliveryConfigJson }
      bySlug: onlineShops(where: { slug: { eq: $slug } }, limit: 1) { id businessId }
      branches(where: { businessId: { eq: $businessId } }) { id isActive }
    }`,
    { businessId, slug }
  );

  const existingShop = existingData?.byBiz?.[0] || null;
  const existingFulfillmentBranchId = existingShop?.fulfillmentBranchId || null;
  const allBranches = existingData?.branches || [];
  const activeBranches = allBranches.filter((branch) => branch.isActive !== false);

  // Resolve fulfillmentBranchId with clear precedence rules
  let fulfillmentBranchId = null;

  if (requestedBranchId) {
    // Explicit branch provided: validate ownership and active status
    const requestedBranch = allBranches.find((b) => b.id === requestedBranchId);
    if (!requestedBranch) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: "Selected fulfillment branch does not belong to this business.",
      };
    }
    if (requestedBranch.isActive === false) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: "Selected fulfillment branch is not an active branch of this business.",
      };
    }
    fulfillmentBranchId = requestedBranchId;
  } else if (existingFulfillmentBranchId) {
    // No explicit branch: preserve existing fulfillment branch if it's still active and valid
    const existingBranchStillValid = activeBranches.some(
      (b) => b.id === existingFulfillmentBranchId
    );
    if (existingBranchStillValid) {
      fulfillmentBranchId = existingFulfillmentBranchId;
    } else {
      // Existing branch is no longer active; fall through to auto-selection logic
      fulfillmentBranchId = null;
    }
  }

  // Auto-select if still not resolved
  if (!fulfillmentBranchId) {
    if (activeBranches.length === 0) {
      return {
        ok: false,
        status: 422,
        code: "FULFILLMENT_BRANCH_REQUIRED",
        message: "Please create an active business branch before configuring your Online Shop.",
      };
    }
    if (activeBranches.length === 1) {
      fulfillmentBranchId = activeBranches[0].id;
    } else {
      // Multiple active branches exist and no explicit selection: require explicit choice
      return {
        ok: false,
        status: 422,
        code: "AMBIGUOUS_FULFILLMENT_BRANCH",
        message:
          "Multiple active branches exist. Please explicitly select a fulfillment branch.",
      };
    }
  }

  // Final safety check (should never fail given logic above, but defense in depth)
  const chosenBranch = allBranches.find((b) => b.id === fulfillmentBranchId);
  if (!chosenBranch || chosenBranch.isActive === false) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Resolved fulfillment branch is invalid or inactive.",
    };
  }

  const slugOwner = existingData?.bySlug?.[0];
  if (slugOwner && slugOwner.businessId !== businessId) {
    return {
      ok: false,
      status: 409,
      code: "SLUG_TAKEN",
      message: "This store URL slug is already in use by another business.",
      fieldErrors: {
        slug: "This store URL slug is already in use by another business.",
      },
    };
  }

  const isEnabled = Boolean(body?.isEnabled);
  const requestedStatus = body?.publicationStatus
    ? String(body.publicationStatus).trim().toUpperCase()
    : null;

  if (requestedStatus && !STORE_PUBLICATION_STATUSES.includes(requestedStatus)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: `Publication status must be one of: ${STORE_PUBLICATION_STATUSES.join(", ")}.`,
      fieldErrors: {
        publicationStatus: "Select Draft, Published, or Unpublished.",
      },
    };
  }

  if (requestedStatus === "PUBLISHED" && !isEnabled) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Activate the online store before publishing it.",
      fieldErrors: {
        publicationStatus: "Store must be active before it can be published.",
      },
    };
  }

  let publicationStatus;
  if (requestedStatus) {
    publicationStatus = requestedStatus;
  } else if (isEnabled && body?.isPublished) {
    publicationStatus = "PUBLISHED";
  } else if (existingShop) {
    publicationStatus = "UNPUBLISHED";
  } else {
    publicationStatus = "DRAFT";
  }

  const isPublished = isEnabled && publicationStatus === "PUBLISHED";

  const existingDeliveryConfig = parseJsonSafe(existingShop?.deliveryConfigJson, {});
  const deliveryConfigJson = JSON.stringify({
    ...existingDeliveryConfig,
    deliveryFee: Math.round(deliveryFee * 100) / 100,
    freeDeliveryAbove:
      freeDeliveryAbove !== null ? Math.round(freeDeliveryAbove * 100) / 100 : null,
    minOrderAmount: Math.round(minOrderAmount * 100) / 100,
    estimatedDeliveryText,
    tagline,
    description,
    contactEmail,
    contactPhone,
    publicationStatus,
  });

  if (hasAddressOrHoursUpdate) {
    await executeAdminGraphql(
      `mutation UpdateBusinessStoreAddressAndHours(
        $id: UUID!, $addressLine1: String, $city: String, $state: String,
        $postalCode: String, $country: String, $operatingHours: String, $updatedAt: Timestamp!
      ) {
        business_update(
          id: $id
          data: {
            addressLine1: $addressLine1
            city: $city
            state: $state
            postalCode: $postalCode
            country: $country
            operatingHours: $operatingHours
            updatedAt: $updatedAt
          }
        )
      }`,
      {
        id: businessId,
        addressLine1,
        city,
        state,
        postalCode,
        country,
        operatingHours,
        updatedAt: new Date().toISOString(),
      }
    );
  }

  if (existingShop) {
    await executeAdminGraphql(
      `mutation UpdateOnlineShop(
        $id: UUID!, $fulfillmentBranchId: UUID, $isEnabled: Boolean!, $isPublished: Boolean!,
        $shopName: String!, $slug: String!, $logoUrl: String,
        $bannerUrl: String, $deliveryConfigJson: String, $updatedAt: Timestamp!
      ) {
        onlineShop_update(
          id: $id
          data: {
            fulfillmentBranchId: $fulfillmentBranchId
            isEnabled: $isEnabled
            isPublished: $isPublished
            shopName: $shopName
            slug: $slug
            logoUrl: $logoUrl
            bannerUrl: $bannerUrl
            deliveryConfigJson: $deliveryConfigJson
            updatedAt: $updatedAt
          }
        )
      }`,
      {
        id: existingShop.id,
        fulfillmentBranchId,
        isEnabled,
        isPublished,
        shopName,
        slug,
        logoUrl,
        bannerUrl,
        deliveryConfigJson,
        updatedAt: new Date().toISOString(),
      }
    );
  } else {
    await executeAdminGraphql(
      `mutation InsertOnlineShop(
        $id: UUID!, $businessId: UUID!, $fulfillmentBranchId: UUID, $isEnabled: Boolean!,
        $isPublished: Boolean!, $shopName: String!, $slug: String!,
        $logoUrl: String, $bannerUrl: String, $deliveryConfigJson: String
      ) {
        onlineShop_insert(
          data: {
            id: $id
            businessId: $businessId
            fulfillmentBranchId: $fulfillmentBranchId
            isEnabled: $isEnabled
            isPublished: $isPublished
            shopName: $shopName
            slug: $slug
            logoUrl: $logoUrl
            bannerUrl: $bannerUrl
            deliveryConfigJson: $deliveryConfigJson
          }
        )
      }`,
      {
        id: crypto.randomUUID(),
        businessId,
        fulfillmentBranchId,
        isEnabled,
        isPublished,
        shopName,
        slug,
        logoUrl,
        bannerUrl,
        deliveryConfigJson,
      }
    );
  }

  await emitBusinessNotifications({
    businessId,
    type: "BUSINESS",
    title: existingShop ? "Store configuration updated" : "Online store created",
    message: `Store "${shopName}" (/shop/${slug}) is ${isEnabled ? "Active" : "Inactive"} · ${publicationStatus}.`,
    referenceType: "ONLINE_SHOP",
    referenceId: businessId,
    actionUrl: "/dashboard/shop",
  }).catch(() => null);

  revalidateStorefrontSlug(slug);

  return {
    ok: true,
    status: 200,
    data: await getShopOverviewForBusiness(businessId),
  };
}


export async function toggleShopProductPublish(session, productId, isPublished) {
  if (!isValidUuid(productId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid productId." };
  }
  const businessId = session.business.id;
  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const data = await executeAdminGraphql(
    `query GetProductForPublish($id: UUID!) {
      product(id: $id) { id businessId isActive }
    }`,
    { id: productId }
  );
  const product = data?.product;
  if (!product) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Product not found." };
  }
  if (product.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Access denied." };
  }

  const nextPublished = Boolean(isPublished);
  const nowIso = new Date().toISOString();
  await executeAdminGraphql(
    `mutation UpdateProductPublish($id: UUID!, $isPublished: Boolean!, $publishedAt: Timestamp, $updatedAt: Timestamp!) {
      product_update(id: $id, data: { isPublished: $isPublished, publishedAt: $publishedAt, updatedAt: $updatedAt })
    }`,
    {
      id: productId,
      isPublished: nextPublished,
      publishedAt: nextPublished ? nowIso : null,
      updatedAt: nowIso,
    }
  );

  return {
    ok: true,
    status: 200,
    data: { id: productId, isPublished: nextPublished },
  };
}

export async function updateStorefrontProduct(session, productId, body) {
  if (!isValidUuid(productId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid productId." };
  }
  const businessId = session.business.id;
  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const data = await executeAdminGraphql(
    `query GetProductAndShopForStorefront($id: UUID!, $businessId: UUID!) {
      product(id: $id) {
        id
        businessId
        isActive
        isPublished
        publishedAt
        categoryId
        imageUrl
      }
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        deliveryConfigJson
      }
      productCategories(where: { businessId: { eq: $businessId } }) {
        id
      }
    }`,
    { id: productId, businessId }
  );

  const product = data?.product;
  if (!product) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Product not found." };
  }
  if (product.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Access denied." };
  }

  const validCategoryIds = new Set((data?.productCategories || []).map((c) => c.id));
  const validated = validateStorefrontProductPayload(body, validCategoryIds);
  if (!validated.ok) {
    return {
      ok: false,
      status: validated.status,
      code: validated.code,
      message: validated.message,
      fieldErrors: validated.fieldErrors,
    };
  }

  const nowIso = new Date().toISOString();
  const nextPublished = validated.data.isPublished;
  const nextPublishedAt = nextPublished ? product.publishedAt || nowIso : null;

  // Update only storefront-safe fields on Product (never touch sellingPrice, costPrice, taxRate, sku, or isActive)
  await executeAdminGraphql(
    `mutation UpdateProductStorefrontFields(
      $id: UUID!,
      $isPublished: Boolean!,
      $publishedAt: Timestamp,
      $categoryId: UUID,
      $imageUrl: String,
      $updatedAt: Timestamp!
    ) {
      product_update(
        id: $id
        data: {
          isPublished: $isPublished
          publishedAt: $publishedAt
          categoryId: $categoryId
          imageUrl: $imageUrl
          updatedAt: $updatedAt
        }
      )
    }`,
    {
      id: productId,
      isPublished: nextPublished,
      publishedAt: nextPublishedAt,
      categoryId: validated.data.categoryId,
      imageUrl: validated.data.imageUrl,
      updatedAt: nowIso,
    }
  );

  const shop = data?.onlineShops?.[0] || null;
  if (shop?.id) {
    const existingConfig = parseJsonSafe(shop.deliveryConfigJson, {});
    const existingStoreProducts = normalizeStoreProductMetaMap(existingConfig?.storeProducts);
    const nextStoreProducts = {
      ...existingStoreProducts,
      [productId]: validated.data.meta,
    };
    await executeAdminGraphql(
      `mutation UpdateOnlineShopProductsMeta(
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
        id: shop.id,
        deliveryConfigJson: JSON.stringify({
          ...existingConfig,
          storeProducts: nextStoreProducts,
        }),
        updatedAt: nowIso,
      }
    );
  }

  return {
    ok: true,
    status: 200,
    data: await getShopOverviewForBusiness(businessId),
  };
}


export async function updateOnlineOrderFulfillment(session, saleId, nextStatus) {
  if (!isValidUuid(saleId)) return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid order ID." };
  return transitionOnlineOrder(session, saleId, String(nextStatus || "").trim().toUpperCase());
}

const DASHBOARD_IN_BATCH_SIZE = 500;
const DASHBOARD_ORDER_LIMIT = 2000;
const DASHBOARD_SALE_ITEM_LIMIT = 5000;
const DASHBOARD_INVENTORY_LIMIT = 2000;
const DASHBOARD_PRODUCT_LIMIT = 1000;

const Q_STOREFRONT_DASHBOARD_META = `
  query GetStorefrontDashboardMeta($businessId: UUID!) {
    onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
      id
      businessId
      fulfillmentBranchId
      isEnabled
      isPublished
      shopName
      slug
      deliveryConfigJson
    }
    businesses(where: { id: { eq: $businessId } }, limit: 1) {
      id
      name
      slug
      timezone
      currency
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      isActive
    }
  }
`;

function chunkDashboardIds(ids, chunkSize = DASHBOARD_IN_BATCH_SIZE) {
  const chunks = [];
  for (let i = 0; i < ids.length; i += chunkSize) {
    chunks.push(ids.slice(i, i + chunkSize));
  }
  return chunks;
}

function getTimezoneOffsetMs(date, timeZone = "Asia/Kolkata") {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const map = {};
    for (const part of parts) {
      if (part.type !== "literal") map[part.type] = part.value;
    }
    const hour = map.hour === "24" ? 0 : Number(map.hour);
    const asUtc = Date.UTC(
      Number(map.year),
      Number(map.month) - 1,
      Number(map.day),
      hour,
      Number(map.minute),
      Number(map.second)
    );
    return asUtc - date.getTime();
  } catch {
    return 0;
  }
}

function getUtcDayStartInTimezone(dateKey, timeZone = "Asia/Kolkata") {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const roughUtc = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const offset1 = getTimezoneOffsetMs(roughUtc, timeZone);
  const adjusted = new Date(roughUtc.getTime() - offset1);
  const offset2 = getTimezoneOffsetMs(adjusted, timeZone);
  return new Date(roughUtc.getTime() - offset2);
}

function addDaysToDateKey(dateKey, days) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || "").trim());
  if (!match) return "";
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return d.toISOString().slice(0, 10);
}

function getUtcDateRangeBounds(fromDate, toDate, timeZone = "Asia/Kolkata") {
  const start = fromDate ? getUtcDayStartInTimezone(fromDate, timeZone) : null;
  const end = toDate ? getUtcDayStartInTimezone(addDaysToDateKey(toDate, 1), timeZone) : null;
  return {
    startIso: start ? start.toISOString() : null,
    endIso: end ? end.toISOString() : null,
  };
}

function buildDashboardOrdersAndStockQuery({
  includeBranchFilter,
  includeDateStart,
  includeDateEnd,
  includeSeparateToday,
  includeInventory,
  includeInventoryBranchFilter,
}) {
  const varDefs = ["$businessId: UUID!"];
  const onlineWhere = [
    "businessId: { eq: $businessId }",
    'transactionType: { eq: "ONLINE_SHOP" }',
  ];
  const otherWhere = [
    "businessId: { eq: $businessId }",
    'transactionType: { ne: "ONLINE_SHOP" }',
    'status: { nin: ["CANCELLED", "VOID"] }',
  ];
  const todayWhere = [
    "businessId: { eq: $businessId }",
    'transactionType: { eq: "ONLINE_SHOP" }',
  ];

  if (includeBranchFilter) {
    varDefs.push("$branchIds: [UUID!]!");
    onlineWhere.push("branchId: { in: $branchIds }");
    otherWhere.push("branchId: { in: $branchIds }");
    todayWhere.push("branchId: { in: $branchIds }");
  }

  const soldAtParts = [];
  if (includeDateStart) {
    varDefs.push("$soldAtFrom: Timestamp!");
    soldAtParts.push("ge: $soldAtFrom");
  }
  if (includeDateEnd) {
    varDefs.push("$soldAtTo: Timestamp!");
    soldAtParts.push("lt: $soldAtTo");
  }
  if (soldAtParts.length > 0) {
    const soldAtFilter = `soldAt: { ${soldAtParts.join(", ")} }`;
    onlineWhere.push(soldAtFilter);
    otherWhere.push(soldAtFilter);
  }

  const sections = [
    `onlineOrders: saleOrders(
      where: { ${onlineWhere.join(", ")} }
      orderBy: [{ soldAt: DESC }]
      limit: ${DASHBOARD_ORDER_LIMIT}
    ) {
      id
      branchId
      customerId
      saleNumber
      invoiceNumber
      customerName
      customerPhone
      customerEmail
      status
      paymentStatus
      fulfillmentStatus
      transactionType
      totalAmount
      refundedAmount
      soldAt
      createdAt
    }`,
    `otherOrders: saleOrders(
      where: { ${otherWhere.join(", ")} }
      limit: ${DASHBOARD_ORDER_LIMIT}
    ) {
      id
      branchId
      status
      totalAmount
      refundedAmount
      soldAt
      createdAt
    }`,
  ];

  if (includeSeparateToday) {
    varDefs.push("$todayStart: Timestamp!", "$todayEnd: Timestamp!");
    todayWhere.push("soldAt: { ge: $todayStart, lt: $todayEnd }");
    sections.push(`todayOnlineOrders: saleOrders(
      where: { ${todayWhere.join(", ")} }
      limit: ${DASHBOARD_ORDER_LIMIT}
    ) {
      id
      branchId
      status
      fulfillmentStatus
      soldAt
      createdAt
    }`);
  }

  if (includeInventory) {
    const invWhere = ["businessId: { eq: $businessId }"];
    if (includeInventoryBranchFilter) {
      varDefs.push("$inventoryBranchIds: [UUID!]!");
      invWhere.push("branchId: { in: $inventoryBranchIds }");
    }
    sections.push(`inventoryItems(
      where: { ${invWhere.join(", ")} }
      limit: ${DASHBOARD_INVENTORY_LIMIT}
    ) {
      branchId
      productId
      quantityOnHand
      reservedQuantity
      reorderLevel
    }`);
    sections.push(`products(
      where: { businessId: { eq: $businessId }, isActive: { eq: true }, isPublished: { eq: true } }
      limit: ${DASHBOARD_PRODUCT_LIMIT}
    ) {
      id
      name
      sku
      imageUrl
      isActive
      isPublished
      category {
        id
        name
      }
    }`);
  }

  return `query GetStorefrontDashboardOrdersAndStock(${varDefs.join(", ")}) {
    ${sections.join("\n    ")}
  }`;
}

const Q_DASHBOARD_SALE_ITEMS_BY_ORDERS = `
  query GetStorefrontDashboardSaleItems($businessId: UUID!, $orderIds: [UUID!]!) {
    saleItems(
      where: { businessId: { eq: $businessId }, saleOrderId: { in: $orderIds } }
      limit: ${DASHBOARD_SALE_ITEM_LIMIT}
    ) {
      id
      saleOrderId
      productId
      quantity
      quantityReturned
      lineTotal
    }
  }
`;

const Q_DASHBOARD_CUSTOMERS_BY_IDS = `
  query GetStorefrontDashboardCustomers($businessId: UUID!, $customerIds: [UUID!]!) {
    customers(
      where: { businessId: { eq: $businessId }, id: { in: $customerIds } }
      limit: ${DASHBOARD_IN_BATCH_SIZE}
    ) {
      id
      fullName
      phone
      email
    }
  }
`;

const Q_DASHBOARD_PRODUCTS_BY_IDS = `
  query GetStorefrontDashboardProductsByIds($businessId: UUID!, $productIds: [UUID!]!) {
    products(
      where: { businessId: { eq: $businessId }, id: { in: $productIds } }
      limit: ${DASHBOARD_IN_BATCH_SIZE}
    ) {
      id
      name
      sku
      imageUrl
      isActive
      isPublished
      category {
        id
        name
      }
    }
  }
`;

function toDateKeyInTimezone(value, timeZone = "Asia/Kolkata") {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function isValidIsoDateParam(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || "").trim());
}

export async function getStorefrontDashboardData(session, filters = {}) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const scope = resolveEffectiveBranchScope(session, filters.branchId);
  if (!scope.ok) {
    return {
      ok: false,
      status: scope.status,
      code: scope.code,
      message: scope.message,
    };
  }

  const fromDate = isValidIsoDateParam(filters.fromDate) ? String(filters.fromDate).trim() : "";
  const toDate = isValidIsoDateParam(filters.toDate) ? String(filters.toDate).trim() : "";
  if (fromDate && toDate && fromDate > toDate) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Start date must be on or before end date.",
    };
  }

  // Phase 1: Lightweight tenant metadata (also provides business timezone for exact DB date bounds).
  const [entitlement, metaData] = await Promise.all([
    getOnlineShopEntitlement(businessId),
    executeAdminGraphql(Q_STOREFRONT_DASHBOARD_META, { businessId }),
  ]);

  const business = metaData?.businesses?.[0] || null;
  const timeZone = business?.timezone || "Asia/Kolkata";
  const todayKey = toDateKeyInTimezone(new Date(), timeZone);
  const rawShop = metaData?.onlineShops?.[0] || null;
  const shop = normalizeShopRecord(rawShop, business);

  const allBranches = (metaData?.branches || []).filter((b) => b.isActive !== false);
  const authorizedSet = scope.restrictToAuthorized
    ? new Set(scope.authorizedBranchIds || [])
    : null;
  const accessibleBranches = authorizedSet
    ? allBranches.filter((b) => authorizedSet.has(b.id))
    : allBranches;
  const branchNameMap = new Map(allBranches.map((b) => [b.id, b.name]));

  const isBranchAllowed = (branchId) => {
    if (!authorizedSet) return true;
    return Boolean(branchId && authorizedSet.has(branchId));
  };

  const isInDateRange = (timestamp) => {
    if (!fromDate && !toDate) return true;
    const key = toDateKeyInTimezone(timestamp, timeZone);
    if (!key) return false;
    if (fromDate && key < fromDate) return false;
    if (toDate && key > toDate) return false;
    return true;
  };

  // Fail closed with zero order/item/inventory/customer reads when user has no authorized branches.
  if (authorizedSet && authorizedSet.size === 0) {
    return {
      ok: true,
      data: {
        entitlement,
        filters: {
          fromDate,
          toDate,
          branchId: scope.branchId || "all",
          branchScope: scope.branchScope,
        },
        branches: accessibleBranches,
        storeStatus: {
          hasStore: Boolean(shop?.id),
          shopName: shop?.shopName || business?.name || "",
          slug: shop?.slug || "",
          storeUrl: shop?.storeUrl || null,
          isEnabled: Boolean(shop?.isEnabled),
          isPublished: Boolean(shop?.isPublished),
          publicationStatus: shop?.publicationStatus || "DRAFT",
          fulfillmentBranchId: shop?.fulfillmentBranchId || null,
          fulfillmentBranchName: shop?.fulfillmentBranchId
            ? branchNameMap.get(shop.fulfillmentBranchId) || null
            : null,
        },
        summary: {
          totalOnlineOrders: 0,
          todayOnlineOrders: 0,
          pendingOrders: 0,
          completedOrders: 0,
          cancelledOrders: 0,
          onlineRevenue: 0,
          otherChannelOrders: 0,
          otherChannelRevenue: 0,
          onlineRevenueSharePct: 0,
        },
        bestSellingProducts: [],
        lowStockProducts: [],
        recentOrders: [],
        recentCustomerActivity: [],
      },
    };
  }

  const targetBranchIds = new Set();
  if (scope.branchId && scope.branchId !== "all") {
    targetBranchIds.add(scope.branchId);
  } else if (shop?.fulfillmentBranchId && isBranchAllowed(shop.fulfillmentBranchId)) {
    targetBranchIds.add(shop.fulfillmentBranchId);
  } else {
    for (const b of accessibleBranches) targetBranchIds.add(b.id);
  }

  const dateBounds = getUtcDateRangeBounds(fromDate, toDate, timeZone);
  const needsSeparateTodayQuery = Boolean(
    (fromDate && todayKey < fromDate) || (toDate && todayKey > toDate)
  );
  const todayBounds = needsSeparateTodayQuery
    ? getUtcDateRangeBounds(todayKey, todayKey, timeZone)
    : null;

  const authorizedBranchList = authorizedSet ? Array.from(authorizedSet) : [];
  const inventoryBranchList = Array.from(targetBranchIds);
  const includeBranchFilter = Boolean(authorizedSet && authorizedBranchList.length > 0);
  const includeInventory = inventoryBranchList.length > 0 || !authorizedSet;
  const includeInventoryBranchFilter = inventoryBranchList.length > 0;

  // Phase 2: DB-filtered orders (scoped by business, branch, channel, and date bounds)
  // plus published products and branch-scoped inventory.
  const phase2Query = buildDashboardOrdersAndStockQuery({
    includeBranchFilter,
    includeDateStart: Boolean(dateBounds.startIso),
    includeDateEnd: Boolean(dateBounds.endIso),
    includeSeparateToday: Boolean(needsSeparateTodayQuery && todayBounds?.startIso && todayBounds?.endIso),
    includeInventory,
    includeInventoryBranchFilter,
  });
  const phase2Vars = { businessId };
  if (includeBranchFilter) phase2Vars.branchIds = authorizedBranchList;
  if (dateBounds.startIso) phase2Vars.soldAtFrom = dateBounds.startIso;
  if (dateBounds.endIso) phase2Vars.soldAtTo = dateBounds.endIso;
  if (needsSeparateTodayQuery && todayBounds?.startIso && todayBounds?.endIso) {
    phase2Vars.todayStart = todayBounds.startIso;
    phase2Vars.todayEnd = todayBounds.endIso;
  }
  if (includeInventory && includeInventoryBranchFilter) {
    phase2Vars.inventoryBranchIds = inventoryBranchList;
  }

  const phase2Data = await executeAdminGraphql(phase2Query, phase2Vars);

  const filteredOnlineOrders = (phase2Data?.onlineOrders || []).filter(
    (o) => isBranchAllowed(o.branchId) && isInDateRange(o.soldAt || o.createdAt)
  );
  const filteredOtherOrders = (phase2Data?.otherOrders || []).filter(
    (o) =>
      o.transactionType !== "ONLINE_SHOP" &&
      isBranchAllowed(o.branchId) &&
      isInDateRange(o.soldAt || o.createdAt)
  );
  const todaySourceOrders = needsSeparateTodayQuery
    ? (phase2Data?.todayOnlineOrders || []).filter((o) => isBranchAllowed(o.branchId))
    : filteredOnlineOrders;

  let todayOnlineOrders = 0;
  let pendingOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  let onlineRevenue = 0;
  const activeOnlineOrderIds = [];

  for (const order of filteredOnlineOrders) {
    const fulfillment = String(order.fulfillmentStatus || "PENDING").toUpperCase();
    const orderStatus = String(order.status || "").toUpperCase();
    const isCancelled = fulfillment === "CANCELLED" || orderStatus === "CANCELLED";

    if (isCancelled) {
      cancelledOrders += 1;
    } else {
      activeOnlineOrderIds.push(order.id);
      if (fulfillment === "DELIVERED") {
        completedOrders += 1;
      } else {
        pendingOrders += 1;
      }
      const net = Math.max(0, Number(order.totalAmount || 0) - Number(order.refundedAmount || 0));
      onlineRevenue += net;
    }
  }

  for (const order of todaySourceOrders) {
    const fulfillment = String(order.fulfillmentStatus || "PENDING").toUpperCase();
    const orderStatus = String(order.status || "").toUpperCase();
    if (fulfillment === "CANCELLED" || orderStatus === "CANCELLED") continue;
    const dateKey = toDateKeyInTimezone(order.soldAt || order.createdAt, timeZone);
    if (dateKey === todayKey) {
      todayOnlineOrders += 1;
    }
  }

  let otherChannelRevenue = 0;
  let otherChannelOrders = 0;
  for (const order of filteredOtherOrders) {
    const orderStatus = String(order.status || "").toUpperCase();
    if (orderStatus === "CANCELLED" || orderStatus === "VOID") continue;
    otherChannelOrders += 1;
    otherChannelRevenue += Math.max(
      0,
      Number(order.totalAmount || 0) - Number(order.refundedAmount || 0)
    );
  }

  const totalChannelRevenue = onlineRevenue + otherChannelRevenue;
  const onlineRevenueSharePct =
    totalChannelRevenue > 0
      ? Math.round((onlineRevenue / totalChannelRevenue) * 1000) / 10
      : 0;

  // Phase 3: Fetch only sale items for active filtered online orders and only
  // customers referenced by filtered online orders (batched if >500 IDs).
  const uniqueCustomerIds = Array.from(
    new Set(filteredOnlineOrders.map((o) => o.customerId).filter(Boolean))
  );
  const saleItemOrderChunks = chunkDashboardIds(activeOnlineOrderIds);
  const customerIdChunks = chunkDashboardIds(uniqueCustomerIds);

  const [saleItemResults, customerResults] = await Promise.all([
    Promise.all(
      saleItemOrderChunks.map((orderIds) =>
        executeAdminGraphql(Q_DASHBOARD_SALE_ITEMS_BY_ORDERS, { businessId, orderIds })
      )
    ),
    Promise.all(
      customerIdChunks.map((customerIds) =>
        executeAdminGraphql(Q_DASHBOARD_CUSTOMERS_BY_IDS, { businessId, customerIds })
      )
    ),
  ]);

  const saleItems = saleItemResults.flatMap((res) => res?.saleItems || []);
  const customers = customerResults.flatMap((res) => res?.customers || []);

  const productMap = new Map((phase2Data?.products || []).map((p) => [p.id, p]));
  const activeOnlineOrderIdSet = new Set(activeOnlineOrderIds);

  const productSalesAgg = new Map();
  for (const item of saleItems) {
    if (!activeOnlineOrderIdSet.has(item.saleOrderId)) continue;
    const netQty = Math.max(0, Number(item.quantity || 0) - Number(item.quantityReturned || 0));
    if (netQty <= 0) continue;
    const prev = productSalesAgg.get(item.productId) || {
      productId: item.productId,
      unitsSold: 0,
      revenue: 0,
      orderIds: new Set(),
    };
    prev.unitsSold += netQty;
    prev.revenue += Number(item.lineTotal || 0);
    prev.orderIds.add(item.saleOrderId);
    productSalesAgg.set(item.productId, prev);
  }

  // Phase 4 (rare): fetch metadata only for sold products not already in the published catalog set.
  const missingProductIds = Array.from(productSalesAgg.keys()).filter((id) => !productMap.has(id));
  if (missingProductIds.length > 0) {
    const missingChunks = chunkDashboardIds(missingProductIds);
    const missingResults = await Promise.all(
      missingChunks.map((productIds) =>
        executeAdminGraphql(Q_DASHBOARD_PRODUCTS_BY_IDS, { businessId, productIds })
      )
    );
    for (const res of missingResults) {
      for (const product of res?.products || []) {
        productMap.set(product.id, product);
      }
    }
  }

  const bestSellingProducts = Array.from(productSalesAgg.values())
    .map((entry) => {
      const product = productMap.get(entry.productId);
      return {
        productId: entry.productId,
        name: product?.name || "Unknown Product",
        sku: product?.sku || "",
        categoryName: product?.category?.name || "General",
        imageUrl: product?.imageUrl || null,
        unitsSold: entry.unitsSold,
        revenue: Math.round(entry.revenue * 100) / 100,
        orderCount: entry.orderIds.size,
      };
    })
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
    .slice(0, 8);

  const lowStockProducts = [];
  for (const inv of phase2Data?.inventoryItems || []) {
    if (targetBranchIds.size > 0 && !targetBranchIds.has(inv.branchId)) continue;
    const product = productMap.get(inv.productId);
    if (!product || product.isActive === false || !product.isPublished) continue;
    const available = Math.max(0, Number(inv.quantityOnHand || 0) - Number(inv.reservedQuantity || 0));
    const reorderLevel = Number(inv.reorderLevel || 0);
    const threshold = reorderLevel > 0 ? reorderLevel : 5;
    if (available <= threshold) {
      lowStockProducts.push({
        productId: product.id,
        name: product.name,
        sku: product.sku || "",
        branchId: inv.branchId,
        branchName: branchNameMap.get(inv.branchId) || "Branch",
        availableStock: available,
        reorderLevel: threshold,
        isOutOfStock: available === 0,
      });
    }
  }
  lowStockProducts.sort((a, b) => a.availableStock - b.availableStock);

  const sortedFilteredOnlineOrders = [...filteredOnlineOrders].sort((a, b) =>
    String(b.soldAt || b.createdAt || "").localeCompare(String(a.soldAt || a.createdAt || ""))
  );

  const recentOrders = sortedFilteredOnlineOrders.slice(0, 10).map((o) => ({
    id: o.id,
    saleNumber: o.saleNumber,
    invoiceNumber: o.invoiceNumber,
    branchId: o.branchId,
    branchName: branchNameMap.get(o.branchId) || "Branch",
    customerName: o.customerName || "Online Customer",
    customerPhone: o.customerPhone || "",
    customerEmail: o.customerEmail || "",
    totalAmount: Number(o.totalAmount || 0),
    paymentStatus: o.paymentStatus || "PENDING",
    fulfillmentStatus: o.fulfillmentStatus || "PENDING",
    soldAt: o.soldAt || o.createdAt,
  }));

  const customerById = new Map(customers.map((c) => [c.id, c]));
  const customerActivityMap = new Map();
  for (const order of sortedFilteredOnlineOrders) {
    const matchedCustomer = order.customerId ? customerById.get(order.customerId) : null;
    const key =
      order.customerId ||
      order.customerPhone ||
      order.customerEmail ||
      order.id;
    const existing = customerActivityMap.get(key) || {
      id: key,
      customerName:
        matchedCustomer?.fullName || order.customerName || order.customerPhone || "Guest Customer",
      customerPhone: matchedCustomer?.phone || order.customerPhone || "",
      customerEmail: matchedCustomer?.email || order.customerEmail || "",
      onlineOrdersCount: 0,
      onlineSpent: 0,
      lastOrderAt: order.soldAt || order.createdAt,
      lastOrderNumber: order.invoiceNumber || order.saleNumber,
      lastFulfillmentStatus: order.fulfillmentStatus || "PENDING",
    };
    existing.onlineOrdersCount += 1;
    const f = String(order.fulfillmentStatus || "PENDING").toUpperCase();
    const s = String(order.status || "").toUpperCase();
    if (f !== "CANCELLED" && s !== "CANCELLED") {
      existing.onlineSpent += Math.max(
        0,
        Number(order.totalAmount || 0) - Number(order.refundedAmount || 0)
      );
    }
    customerActivityMap.set(key, existing);
  }

  const recentCustomerActivity = Array.from(customerActivityMap.values())
    .sort((a, b) => String(b.lastOrderAt || "").localeCompare(String(a.lastOrderAt || "")))
    .slice(0, 8)
    .map((c) => ({
      ...c,
      onlineSpent: Math.round(c.onlineSpent * 100) / 100,
    }));

  return {
    ok: true,
    data: {
      entitlement,
      filters: {
        fromDate,
        toDate,
        branchId: scope.branchId || "all",
        branchScope: scope.branchScope,
      },
      branches: accessibleBranches,
      storeStatus: {
        hasStore: Boolean(shop?.id),
        shopName: shop?.shopName || business?.name || "",
        slug: shop?.slug || "",
        storeUrl: shop?.storeUrl || null,
        isEnabled: Boolean(shop?.isEnabled),
        isPublished: Boolean(shop?.isPublished),
        publicationStatus: shop?.publicationStatus || "DRAFT",
        fulfillmentBranchId: shop?.fulfillmentBranchId || null,
        fulfillmentBranchName: shop?.fulfillmentBranchId
          ? branchNameMap.get(shop.fulfillmentBranchId) || null
          : null,
      },
      summary: {
        totalOnlineOrders: filteredOnlineOrders.length,
        todayOnlineOrders,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        onlineRevenue: Math.round(onlineRevenue * 100) / 100,
        otherChannelOrders,
        otherChannelRevenue: Math.round(otherChannelRevenue * 100) / 100,
        onlineRevenueSharePct,
      },
      bestSellingProducts,
      lowStockProducts: lowStockProducts.slice(0, 10),
      recentOrders,
      recentCustomerActivity,
    },
  };
}

export async function updateStoreDesign(session, body) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const action = String(body?.action || "SAVE_DRAFT")
    .trim()
    .toUpperCase();
  if (!["SAVE_DRAFT", "PUBLISH", "RESET"].includes(action)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Design action must be SAVE_DRAFT, PUBLISH, or RESET.",
    };
  }

  const existingRes = await executeAdminGraphql(
    `query GetShopForDesign($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        businessId
        shopName
        slug
        logoUrl
        deliveryConfigJson
      }
    }`,
    { businessId }
  );

  const existingShop = existingRes?.onlineShops?.[0] || null;
  if (!existingShop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store in Store Configuration before customizing its design.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingDesignState = existingConfig?.designConfig || {};
  const specs = normalizeOnlineShopSpecs(existingConfig?.superAdminSpecs, entitlement?.subscription?.features);

  if (action === "PUBLISH" && specs.themes.allowPublishing === false) {
    return {
      ok: false,
      status: 403,
      code: "PUBLISHING_DISABLED",
      message: "Storefront publishing is disabled by Super Admin specifications for this business.",
    };
  }

  let nextDesign;
  if (action === "RESET") {
    nextDesign = mergeStoreDesign(DEFAULT_STORE_DESIGN, {
      branding: {
        logoUrl: existingShop.logoUrl || "",
      },
    });
  } else {
    const validated = validateStoreDesignPayload(body?.design || {});
    if (!validated.ok) {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: validated.message,
        fieldErrors: validated.fieldErrors,
      };
    }
    nextDesign = validated.data;
    if (!specs.themes.allowedThemes.includes(nextDesign.themeId)) {
      return {
        ok: false,
        status: 403,
        code: "THEME_NOT_ALLOWED",
        message: `Theme "${nextDesign.themeId}" is disabled by Super Admin specifications for this business.`,
      };
    }
  }

  const nowIso = new Date().toISOString();
  const nextDesignConfig =
    action === "PUBLISH"
      ? {
          draft: nextDesign,
          published: nextDesign,
          hasUnpublishedChanges: false,
          lastPublishedAt: nowIso,
        }
      : {
          draft: nextDesign,
          published: existingDesignState.published || null,
          hasUnpublishedChanges: true,
          lastPublishedAt: existingDesignState.lastPublishedAt || null,
        };

  const nextLogoUrl =
    action === "PUBLISH" && nextDesign.branding?.logoUrl
      ? nextDesign.branding.logoUrl
      : existingShop.logoUrl || null;

  await executeAdminGraphql(
    `mutation UpdateOnlineShopDesign(
      $id: UUID!,
      $logoUrl: String,
      $deliveryConfigJson: String!,
      $updatedAt: Timestamp!
    ) {
      onlineShop_update(
        id: $id
        data: {
          logoUrl: $logoUrl
          deliveryConfigJson: $deliveryConfigJson
          updatedAt: $updatedAt
        }
      )
    }`,
    {
      id: existingShop.id,
      logoUrl: nextLogoUrl,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        designConfig: nextDesignConfig,
      }),
      updatedAt: nowIso,
    }
  );

  if (action === "PUBLISH") {
    await emitBusinessNotifications({
      businessId,
      type: "BUSINESS",
      title: "Storefront design published",
      message: `Theme "${nextDesign.themeId}" was published for "${existingShop.shopName}".`,
      referenceType: "ONLINE_SHOP",
      referenceId: businessId,
      actionUrl: "/dashboard/shop",
    }).catch(() => null);
    revalidateStorefrontSlug(existingShop.slug);
  }

  return {
    ok: true,
    status: 200,
    data: await getShopOverviewForBusiness(businessId),
  };
}


async function getExistingShopForPages(businessId) {
  const res = await executeAdminGraphql(
    `query GetShopForPages($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        businessId
        shopName
        slug
        deliveryConfigJson
      }
    }`,
    { businessId }
  );
  return res?.onlineShops?.[0] || null;
}

async function persistStorePages(shop, existingConfig, nextPages) {
  const nowIso = new Date().toISOString();
  await executeAdminGraphql(
    `mutation UpdateOnlineShopPages(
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
      id: shop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        storePages: nextPages,
      }),
      updatedAt: nowIso,
    }
  );
  revalidateStorefrontSlug(shop.slug);
}

export async function upsertStorePage(session, body, pageId = null) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store in Store Configuration before managing pages.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingPages = normalizeStorePages(existingConfig?.storePages, existingShop.slug);
  const targetId = pageId || (body?.id ? String(body.id).trim() : null);
  const existingPage = targetId ? existingPages.find((p) => p.id === targetId) : null;

  if (targetId && !existingPage) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Store page not found.",
    };
  }

  const validated = validateStorePagePayload(body, existingPages, existingPage?.id || null);
  if (!validated.ok) {
    return {
      ok: false,
      status: validated.status,
      code: validated.code,
      message: validated.message,
      fieldErrors: validated.fieldErrors,
    };
  }

  const nowIso = new Date().toISOString();
  const nextPage = {
    id: existingPage ? existingPage.id : crypto.randomUUID(),
    ...validated.data,
    publishedAt:
      validated.data.status === "PUBLISHED"
        ? existingPage?.publishedAt || nowIso
        : existingPage?.publishedAt || null,
    createdAt: existingPage?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  const nextPages = existingPage
    ? existingPages.map((p) => (p.id === existingPage.id ? nextPage : p))
    : [...existingPages, nextPage];

  await persistStorePages(existingShop, existingConfig, nextPages);

  return {
    ok: true,
    status: existingPage ? 200 : 201,
    data: {
      page: {
        ...nextPage,
        url: existingShop.slug ? `/shop/${existingShop.slug}/pages/${nextPage.slug}` : null,
      },
      pages: normalizeStorePages(nextPages, existingShop.slug),
    },
  };
}

export async function deleteStorePage(session, pageId) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Online store not found.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingPages = normalizeStorePages(existingConfig?.storePages, existingShop.slug);
  const target = existingPages.find((p) => p.id === String(pageId || "").trim());
  if (!target) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Store page not found.",
    };
  }

  const nextPages = existingPages
    .filter((p) => p.id !== target.id)
    .map((p, index) => ({ ...p, sortOrder: index }));

  await persistStorePages(existingShop, existingConfig, nextPages);

  return {
    ok: true,
    status: 200,
    data: {
      deletedId: target.id,
      pages: normalizeStorePages(nextPages, existingShop.slug),
    },
  };
}

export async function reorderStorePages(session, orderedIds = []) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "orderedIds must be a non-empty array of page IDs.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Online store not found.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingPages = normalizeStorePages(existingConfig?.storePages, existingShop.slug);
  const orderIndex = new Map(orderedIds.map((id, idx) => [String(id), idx]));

  const nextPages = [...existingPages]
    .sort((a, b) => {
      const ia = orderIndex.has(a.id) ? orderIndex.get(a.id) : 9999 + a.sortOrder;
      const ib = orderIndex.has(b.id) ? orderIndex.get(b.id) : 9999 + b.sortOrder;
      return ia - ib;
    })
    .map((p, index) => ({
      ...p,
      sortOrder: index,
      updatedAt: new Date().toISOString(),
    }));

  await persistStorePages(existingShop, existingConfig, nextPages);

  return {
    ok: true,
    status: 200,
    data: {
      pages: normalizeStorePages(nextPages, existingShop.slug),
    },
  };
}

async function persistStoreBanners(shop, existingConfig, nextBanners) {
  const nowIso = new Date().toISOString();
  await executeAdminGraphql(
    `mutation UpdateOnlineShopBanners(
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
      id: shop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        storeBanners: nextBanners,
      }),
      updatedAt: nowIso,
    }
  );
  revalidateStorefrontSlug(shop.slug);
}

export async function upsertStoreBanner(session, body, bannerId = null) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store in Store Configuration before managing banners.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const specs = normalizeOnlineShopSpecs(existingConfig?.superAdminSpecs, entitlement?.subscription?.features);
  if (specs.branding.allowCustomBanners === false) {
    return {
      ok: false,
      status: 403,
      code: "BANNERS_DISABLED",
      message: "Custom banners are disabled by Super Admin specifications for this business.",
    };
  }
  const existingBanners = normalizeStoreBanners(existingConfig?.storeBanners);
  const targetId = bannerId || (body?.id ? String(body.id).trim() : null);
  if (!targetId && existingBanners.length >= specs.limits.maxBanners) {
    return {
      ok: false,
      status: 422,
      code: "BANNER_LIMIT_REACHED",
      message: `Maximum of ${specs.limits.maxBanners} banners allowed by your Online Shop specifications.`,
    };
  }
  const existingBanner = targetId ? existingBanners.find((b) => b.id === targetId) : null;

  if (targetId && !existingBanner) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Store banner not found.",
    };
  }

  const validated = validateBannerPayload(body, existingBanners);
  if (!validated.ok) {
    return {
      ok: false,
      status: validated.status,
      code: validated.code,
      message: validated.message,
      fieldErrors: validated.fieldErrors,
    };
  }

  const nowIso = new Date().toISOString();
  const nextBanner = {
    id: existingBanner ? existingBanner.id : crypto.randomUUID(),
    ...validated.data,
    createdAt: existingBanner?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  const nextBanners = existingBanner
    ? existingBanners.map((b) => (b.id === existingBanner.id ? nextBanner : b))
    : [...existingBanners, nextBanner];

  await persistStoreBanners(existingShop, existingConfig, nextBanners);

  return {
    ok: true,
    status: existingBanner ? 200 : 201,
    data: {
      banner: nextBanner,
      banners: normalizeStoreBanners(nextBanners),
    },
  };
}

export async function deleteStoreBanner(session, bannerId) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Online store not found.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingBanners = normalizeStoreBanners(existingConfig?.storeBanners);
  const target = existingBanners.find((b) => b.id === String(bannerId || "").trim());
  if (!target) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Store banner not found.",
    };
  }

  const nextBanners = existingBanners
    .filter((b) => b.id !== target.id)
    .map((b, index) => ({ ...b, sortOrder: index }));

  await persistStoreBanners(existingShop, existingConfig, nextBanners);

  return {
    ok: true,
    status: 200,
    data: {
      deletedId: target.id,
      banners: normalizeStoreBanners(nextBanners),
    },
  };
}

export async function reorderStoreBanners(session, orderedIds = []) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "orderedIds must be a non-empty array of banner IDs.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Online store not found.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingBanners = normalizeStoreBanners(existingConfig?.storeBanners);
  const orderIndex = new Map(orderedIds.map((id, idx) => [String(id), idx]));

  const nextBanners = [...existingBanners]
    .sort((a, b) => {
      const ia = orderIndex.has(a.id) ? orderIndex.get(a.id) : 9999 + a.sortOrder;
      const ib = orderIndex.has(b.id) ? orderIndex.get(b.id) : 9999 + b.sortOrder;
      return ia - ib;
    })
    .map((b, index) => ({
      ...b,
      sortOrder: index,
      updatedAt: new Date().toISOString(),
    }));

  await persistStoreBanners(existingShop, existingConfig, nextBanners);

  return {
    ok: true,
    status: 200,
    data: {
      banners: normalizeStoreBanners(nextBanners),
    },
  };
}

export async function updateBannerCarouselSettings(session, input = {}) {
  const businessId = session.business.id;
  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.hasAccess) {
    return {
      ok: false,
      status: 403,
      code: "FEATURE_NOT_ENTITLED",
      message: "Your subscription does not include Online Shop.",
    };
  }
  const existingData = await executeAdminGraphql(
    `query GetShopForCarousel($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id businessId slug deliveryConfigJson
      }
    }`,
    { businessId }
  );
  const existingShop = existingData?.onlineShops?.[0];
  if (!existingShop) {
    return { ok: false, status: 404, code: "STORE_NOT_FOUND", message: "Online shop not found." };
  }
  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const carouselSettings = normalizeCarouselSettings(input);
  await executeAdminGraphql(
    `mutation UpdateBannerCarouselSettings($id: UUID!, $businessId: UUID!, $deliveryConfigJson: String!) {
      onlineShop_updateMany(
        where: { id: { eq: $id }, businessId: { eq: $businessId } },
        data: { deliveryConfigJson: $deliveryConfigJson, updatedAt_expr: "request.time" }
      )
    }`,
    {
      id: existingShop.id,
      businessId,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        bannerCarousel: carouselSettings,
      }),
    }
  );
  revalidateStorefrontSlug(existingShop.slug);
  return {
    ok: true,
    status: 200,
    data: { carouselSettings },
  };
}

async function getCategoryContextForBusiness(businessId) {
  const data = await executeAdminGraphql(
    `query GetStorefrontCategoryContext($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        businessId
        slug
        deliveryConfigJson
      }
      productCategories(where: { businessId: { eq: $businessId } }) {
        id
        businessId
        name
        description
        isActive
        createdAt
        updatedAt
      }
      products(where: { businessId: { eq: $businessId } }, limit: 2000) {
        id
        name
        sku
        categoryId
        isActive
        isPublished
      }
    }`,
    { businessId }
  );

  const shop = data?.onlineShops?.[0] || null;
  const config = parseJsonSafe(shop?.deliveryConfigJson, {});
  const categories = data?.productCategories || [];
  const products = data?.products || [];
  const metaMap = normalizeCategoryMetadataMap(config?.storeCategories);

  return {
    shop,
    config,
    rawCategories: categories,
    products,
    metaMap,
  };
}

async function persistCategoryMetadata(shop, existingConfig, nextMetaMap) {
  if (!shop?.id) return;
  await executeAdminGraphql(
    `mutation UpdateOnlineShopCategoryMeta(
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
      id: shop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        storeCategories: nextMetaMap,
      }),
      updatedAt: new Date().toISOString(),
    }
  );
}

export async function listStorefrontCategoriesForBusiness(businessId) {
  const ctx = await getCategoryContextForBusiness(businessId);
  const categories = mergeCategoriesWithStorefrontMeta(
    ctx.rawCategories,
    ctx.products,
    ctx.metaMap
  );
  return {
    hasStore: Boolean(ctx.shop?.id),
    categories,
    products: ctx.products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku || "",
      categoryId: p.categoryId || null,
      isActive: p.isActive !== false,
      isPublished: Boolean(p.isPublished),
    })),
  };
}

export async function upsertStorefrontCategory(session, body, categoryId = null) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const targetId = categoryId ? String(categoryId).trim() : null;
  if (targetId && !isValidUuid(targetId)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Invalid category ID format.",
    };
  }

  const ctx = await getCategoryContextForBusiness(businessId);
  const existingCategory = targetId
    ? ctx.rawCategories.find((c) => c.id === targetId) || (await getCategoryById(targetId))
    : null;

  if (targetId && !existingCategory) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Category not found.",
    };
  }
  if (existingCategory && existingCategory.businessId !== businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "You do not have access to this category.",
    };
  }

  const validated = validateStorefrontCategoryPayload(
    body,
    ctx.rawCategories,
    ctx.metaMap,
    existingCategory?.id || null
  );
  if (!validated.ok) {
    return {
      ok: false,
      status: validated.status,
      code: validated.code,
      message: validated.message,
      fieldErrors: validated.fieldErrors,
    };
  }

  if (!existingCategory || validated.data.name !== existingCategory.name) {
    const dup = await findCategoryByName(businessId, validated.data.name);
    if (dup && dup.id !== existingCategory?.id) {
      return {
        ok: false,
        status: 409,
        code: "CONFLICT",
        message: `Category "${validated.data.name}" already exists.`,
        fieldErrors: {
          name: `Category "${validated.data.name}" already exists.`,
        },
      };
    }
  }

  const savedCategory = existingCategory
    ? await updateCategoryById(existingCategory.id, {
        name: validated.data.name,
        description: validated.data.description,
        isActive: validated.data.isActive,
      })
    : await createCategoryForBusiness(businessId, {
        name: validated.data.name,
        description: validated.data.description,
        isActive: validated.data.isActive,
      });

  const savedId = savedCategory?.id || existingCategory?.id;
  if (ctx.shop?.id && savedId) {
    const nextMetaMap = {
      ...ctx.metaMap,
      [savedId]: validated.data.meta,
    };
    await persistCategoryMetadata(ctx.shop, ctx.config, nextMetaMap);
  }

  // Optional category-to-product assignment sync
  if (Array.isArray(body?.assignedProductIds) && savedId) {
    const desiredIds = new Set(
      body.assignedProductIds.map((id) => String(id).trim()).filter(isValidUuid)
    );
    const nowIso = new Date().toISOString();
    const updates = [];
    for (const p of ctx.products) {
      const shouldBeInCategory = desiredIds.has(p.id);
      const isInCategory = p.categoryId === savedId;
      if (shouldBeInCategory && !isInCategory) {
        updates.push(
          executeAdminGraphql(
            `mutation AssignProductCategory($id: UUID!, $categoryId: UUID, $updatedAt: Timestamp!) {
              product_update(id: $id, data: { categoryId: $categoryId, updatedAt: $updatedAt })
            }`,
            { id: p.id, categoryId: savedId, updatedAt: nowIso }
          )
        );
      } else if (!shouldBeInCategory && isInCategory) {
        updates.push(
          executeAdminGraphql(
            `mutation UnassignProductCategory($id: UUID!, $updatedAt: Timestamp!) {
              product_update(id: $id, data: { categoryId: null, updatedAt: $updatedAt })
            }`,
            { id: p.id, updatedAt: nowIso }
          )
        );
      }
    }
    if (updates.length > 0) {
      await Promise.all(updates);
    }
  }

  const refreshed = await listStorefrontCategoriesForBusiness(businessId);
  const category = refreshed.categories.find((c) => c.id === savedId) || null;

  return {
    ok: true,
    status: existingCategory ? 200 : 201,
    data: {
      category,
      ...refreshed,
    },
  };
}

export async function deleteStorefrontCategory(session, categoryId) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }
  if (!isValidUuid(categoryId)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Invalid category ID format.",
    };
  }

  const ctx = await getCategoryContextForBusiness(businessId);
  const target = ctx.rawCategories.find((c) => c.id === categoryId);
  if (!target) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Category not found.",
    };
  }
  if (target.businessId !== businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "You do not have access to this category.",
    };
  }

  const linkedProducts = ctx.products.filter((p) => p.categoryId === categoryId);
  const activeLinkedProducts = linkedProducts.filter((p) => p.isActive !== false);
  if (activeLinkedProducts.length > 0) {
    return {
      ok: false,
      status: 409,
      code: "CATEGORY_IN_USE",
      message: `Cannot delete "${target.name}" because ${activeLinkedProducts.length} active product(s) are assigned to it. Reassign or deactivate those products first.`,
    };
  }

  const childCategories = ctx.rawCategories.filter(
    (c) => c.id !== categoryId && ctx.metaMap[c.id]?.parentCategoryId === categoryId
  );
  if (childCategories.length > 0) {
    return {
      ok: false,
      status: 409,
      code: "CATEGORY_HAS_CHILDREN",
      message: `Cannot delete "${target.name}" because ${childCategories.length} child category(ies) depend on it.`,
    };
  }

  if (linkedProducts.length > 0) {
    return {
      ok: false,
      status: 409,
      code: "CATEGORY_IN_USE",
      message: `Cannot delete "${target.name}" because ${linkedProducts.length} archived product(s) still reference it. Deactivate the category instead.`,
    };
  }

  await executeAdminGraphql(
    `mutation DeleteProductCategory($id: UUID!) {
      productCategory_delete(id: $id)
    }`,
    { id: categoryId }
  );

  if (ctx.shop?.id && ctx.metaMap[categoryId]) {
    const nextMetaMap = { ...ctx.metaMap };
    delete nextMetaMap[categoryId];
    await persistCategoryMetadata(ctx.shop, ctx.config, nextMetaMap);
  }

  const refreshed = await listStorefrontCategoriesForBusiness(businessId);
  return {
    ok: true,
    status: 200,
    data: {
      deletedId: categoryId,
      ...refreshed,
    },
  };
}

export async function reorderStorefrontCategories(session, orderedIds = []) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "orderedIds must be a non-empty array of category IDs.",
    };
  }

  const ctx = await getCategoryContextForBusiness(businessId);
  if (!ctx.shop?.id) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store before reordering storefront categories.",
    };
  }

  const merged = mergeCategoriesWithStorefrontMeta(
    ctx.rawCategories,
    ctx.products,
    ctx.metaMap
  );
  const orderIndex = new Map(orderedIds.map((id, idx) => [String(id), idx]));
  const sorted = [...merged].sort((a, b) => {
    const ia = orderIndex.has(a.id) ? orderIndex.get(a.id) : 9999 + a.sortOrder;
    const ib = orderIndex.has(b.id) ? orderIndex.get(b.id) : 9999 + b.sortOrder;
    return ia - ib;
  });

  const nextMetaMap = { ...ctx.metaMap };
  sorted.forEach((cat, idx) => {
    nextMetaMap[cat.id] = {
      parentCategoryId: cat.parentCategoryId || null,
      imageUrl: cat.imageUrl || "",
      sortOrder: idx,
      isFeatured: Boolean(cat.isFeatured),
      isVisibleOnStorefront: Boolean(cat.isVisibleOnStorefront),
      publicationStatus: cat.publicationStatus || "PUBLISHED",
    };
  });

  await persistCategoryMetadata(ctx.shop, ctx.config, nextMetaMap);
  const refreshed = await listStorefrontCategoriesForBusiness(businessId);
  return {
    ok: true,
    status: 200,
    data: refreshed,
  };
}

export async function getStorefrontInventoryStatus(session, filters = {}) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const scope = resolveEffectiveBranchScope(session, filters.branchId);
  if (!scope.ok) {
    return {
      ok: false,
      status: scope.status,
      code: scope.code,
      message: scope.message,
    };
  }

  const data = await executeAdminGraphql(
    `query GetStorefrontInventoryStatus($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        fulfillmentBranchId
      }
      branches(where: { businessId: { eq: $businessId } }) {
        id
        name
        code
        isActive
      }
      products(where: { businessId: { eq: $businessId } }, limit: 1000) {
        id
        name
        sku
        isActive
        isPublished
      }
      inventoryItems(where: { businessId: { eq: $businessId } }, limit: 2000) {
        id
        branchId
        productId
        quantityOnHand
        reservedQuantity
        reorderLevel
      }
      inventoryReservations(
        where: {
          _and: [
            { businessId: { eq: $businessId } }
            { status: { eq: "ACTIVE" } }
          ]
        }
        limit: 1000
      ) {
        id
        branchId
        productId
        saleOrderId
        quantity
        expiresAt
        createdAt
      }
      stockMovements(where: { businessId: { eq: $businessId } }, limit: 500) {
        id
        branchId
        productId
        movementType
        quantityChange
        quantityBefore
        quantityAfter
        reason
        referenceId
        createdAt
      }
    }`,
    { businessId }
  );

  const authorizedSet = scope.restrictToAuthorized
    ? new Set(scope.authorizedBranchIds || [])
    : null;
  const isBranchAllowed = (bId) => (!authorizedSet ? true : Boolean(bId && authorizedSet.has(bId)));

  const branches = (data?.branches || []).filter(
    (b) => b.isActive !== false && isBranchAllowed(b.id)
  );
  const branchNameMap = new Map(branches.map((b) => [b.id, b.name]));
  const productMap = new Map((data?.products || []).map((p) => [p.id, p]));

  const targetBranchId = scope.branchId || data?.onlineShops?.[0]?.fulfillmentBranchId || null;

  const items = [];
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalReserved = 0;

  for (const inv of data?.inventoryItems || []) {
    if (!isBranchAllowed(inv.branchId)) continue;
    if (targetBranchId && targetBranchId !== "all" && inv.branchId !== targetBranchId) continue;
    const product = productMap.get(inv.productId);
    if (!product || product.isActive === false || !product.isPublished) continue;

    const onHand = Number(inv.quantityOnHand || 0);
    const reserved = Number(inv.reservedQuantity || 0);
    const available = Math.max(0, onHand - reserved);
    const reorderLevel = Number(inv.reorderLevel || 0);
    const threshold = reorderLevel > 0 ? reorderLevel : 5;
    const isOutOfStock = available === 0;
    const isLowStock = !isOutOfStock && available <= threshold;

    if (isOutOfStock) outOfStockCount += 1;
    if (isLowStock) lowStockCount += 1;
    totalReserved += reserved;

    items.push({
      id: inv.id,
      branchId: inv.branchId,
      branchName: branchNameMap.get(inv.branchId) || "Branch",
      productId: product.id,
      productName: product.name,
      sku: product.sku || "",
      quantityOnHand: onHand,
      reservedQuantity: reserved,
      availableStock: available,
      reorderLevel: threshold,
      isLowStock,
      isOutOfStock,
    });
  }

  const onlineMovementTypes = new Set([
    "ONLINE_RESERVE",
    "ONLINE_SALE",
    "ONLINE_RELEASE",
    "SALE_RETURN",
  ]);
  const recentMovements = (data?.stockMovements || [])
    .filter((m) => isBranchAllowed(m.branchId) && onlineMovementTypes.has(m.movementType))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
    .slice(0, 25)
    .map((m) => ({
      ...m,
      branchName: branchNameMap.get(m.branchId) || "Branch",
      productName: productMap.get(m.productId)?.name || "Product",
    }));

  const activeReservations = (data?.inventoryReservations || []).filter((r) =>
    isBranchAllowed(r.branchId)
  );

  return {
    ok: true,
    status: 200,
    data: {
      branches,
      filters: {
        branchId: targetBranchId || "all",
        branchScope: scope.branchScope,
      },
      summary: {
        trackedProducts: items.length,
        lowStockCount,
        outOfStockCount,
        totalReservedUnits: totalReserved,
        activeReservationsCount: activeReservations.length,
      },
      items: items.sort((a, b) => a.availableStock - b.availableStock),
      recentMovements,
    },
  };
}

export async function syncStorefrontInventoryReservations(session) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }
  const result = await reconcileStorefrontReservations(businessId);
  return {
    ok: true,
    status: 200,
    data: result,
  };
}

export async function updateStoreSeoSettings(session, body) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const validated = validateStoreSeoPayload(body?.seoConfig || body || {});
  if (!validated.ok) {
    return validated;
  }

  const requestedSlug =
    body?.slug !== undefined ? String(body.slug || "").trim().toLowerCase() : null;
  if (requestedSlug !== null) {
    if (requestedSlug.length < 3 || requestedSlug.length > 80 || !SLUG_REGEX.test(requestedSlug)) {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Store URL slug must be 3-80 lowercase letters, numbers, or hyphens.",
        fieldErrors: { slug: "Store URL slug must be 3-80 lowercase letters, numbers, or hyphens." },
      };
    }
    if (RESERVED_SHOP_SLUGS.has(requestedSlug)) {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: `"${requestedSlug}" is a reserved route. Choose a different store URL slug.`,
        fieldErrors: { slug: `"${requestedSlug}" is a reserved route.` },
      };
    }
  }

  const existingRes = await executeAdminGraphql(
    `query GetShopForSeo($businessId: UUID!, $slug: String!) {
      byBiz: onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        slug
        deliveryConfigJson
      }
      bySlug: onlineShops(where: { slug: { eq: $slug } }, limit: 1) {
        id
        businessId
      }
    }`,
    { businessId, slug: requestedSlug || "__unused__" }
  );

  const existingShop = existingRes?.byBiz?.[0] || null;
  if (!existingShop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store in Store Configuration before configuring SEO.",
    };
  }

  if (requestedSlug) {
    const slugOwner = existingRes?.bySlug?.[0];
    if (slugOwner && slugOwner.businessId !== businessId) {
      return {
        ok: false,
        status: 409,
        code: "SLUG_TAKEN",
        message: "This store URL slug is already in use by another business.",
        fieldErrors: { slug: "This store URL slug is already in use by another business." },
      };
    }
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const nextSlug = requestedSlug || existingShop.slug;
  const nowIso = new Date().toISOString();

  await executeAdminGraphql(
    `mutation UpdateOnlineShopSeo(
      $id: UUID!,
      $slug: String!,
      $deliveryConfigJson: String!,
      $updatedAt: Timestamp!
    ) {
      onlineShop_update(
        id: $id
        data: {
          slug: $slug
          deliveryConfigJson: $deliveryConfigJson
          updatedAt: $updatedAt
        }
      )
    }`,
    {
      id: existingShop.id,
      slug: nextSlug,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        seoConfig: validated.data,
      }),
      updatedAt: nowIso,
    }
  );

  return {
    ok: true,
    status: 200,
    data: await getShopOverviewForBusiness(businessId),
  };
}


export async function updateStoreShippingSettings(session, body) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const existingRes = await executeAdminGraphql(
    `query GetShopAndBranchesForShipping($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        fulfillmentBranchId
        deliveryConfigJson
      }
      branches(where: { businessId: { eq: $businessId } }) {
        id
        isActive
      }
    }`,
    { businessId }
  );

  const existingShop = existingRes?.onlineShops?.[0] || null;
  if (!existingShop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store in Store Configuration before managing shipping.",
    };
  }

  const activeBranchIds = new Set(
    (existingRes?.branches || []).filter((b) => b.isActive !== false).map((b) => b.id)
  );
  const validated = validateShippingConfigPayload(
    body?.shippingConfig || body || {},
    activeBranchIds
  );
  if (!validated.ok) {
    return validated;
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const primaryMethod =
    validated.data.methods.find((m) => m.isActive) || validated.data.methods[0];
  const nextFulfillmentBranchId =
    validated.data.defaultFulfillmentBranchId || existingShop.fulfillmentBranchId;

  await executeAdminGraphql(
    `mutation UpdateOnlineShopShipping(
      $id: UUID!,
      $fulfillmentBranchId: UUID!,
      $deliveryConfigJson: String!,
      $updatedAt: Timestamp!
    ) {
      onlineShop_update(
        id: $id
        data: {
          fulfillmentBranchId: $fulfillmentBranchId
          deliveryConfigJson: $deliveryConfigJson
          updatedAt: $updatedAt
        }
      )
    }`,
    {
      id: existingShop.id,
      fulfillmentBranchId: nextFulfillmentBranchId,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        deliveryFee: primaryMethod ? primaryMethod.charge : existingConfig.deliveryFee || 0,
        freeDeliveryAbove: primaryMethod ? primaryMethod.freeAbove : existingConfig.freeDeliveryAbove ?? null,
        minOrderAmount: primaryMethod ? primaryMethod.minOrderAmount : existingConfig.minOrderAmount || 0,
        estimatedDeliveryText: primaryMethod
          ? primaryMethod.estimatedDeliveryText
          : existingConfig.estimatedDeliveryText || "2-4 business days",
        shippingConfig: validated.data,
      }),
      updatedAt: new Date().toISOString(),
    }
  );

  return {
    ok: true,
    status: 200,
    data: await getShopOverviewForBusiness(businessId),
  };
}

export async function updateStorePaymentSettings(session, body) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const validated = validatePaymentConfigPayload(body?.paymentConfig || body || {});
  if (!validated.ok) {
    return validated;
  }

  const existingRes = await executeAdminGraphql(
    `query GetShopForPayment($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        deliveryConfigJson
      }
    }`,
    { businessId }
  );
  const existingShop = existingRes?.onlineShops?.[0] || null;
  if (!existingShop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store in Store Configuration before configuring payments.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  await executeAdminGraphql(
    `mutation UpdateOnlineShopPaymentConfig(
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
      id: existingShop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        paymentConfig: validated.data,
      }),
      updatedAt: new Date().toISOString(),
    }
  );

  return {
    ok: true,
    status: 200,
    data: await getShopOverviewForBusiness(businessId),
  };
}

export async function getStorefrontPaymentTransactions(session) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const data = await executeAdminGraphql(
    `query GetStorefrontPayments($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        deliveryConfigJson
      }
      saleOrders(
        where: {
          _and: [
            { businessId: { eq: $businessId } }
            { transactionType: { eq: "ONLINE_SHOP" } }
          ]
        }
        limit: 500
      ) {
        id
        branchId
        saleNumber
        invoiceNumber
        customerName
        customerPhone
        customerEmail
        totalAmount
        paidAmount
        refundedAmount
        paymentStatus
        fulfillmentStatus
        soldAt
        createdAt
      }
      salePayments(where: { businessId: { eq: $businessId } }, limit: 1000) {
        id
        saleOrderId
        amount
        paymentMethod
        referenceNumber
        paidAt
      }
    }`,
    { businessId }
  );

  const shop = data?.onlineShops?.[0] || null;
  const parsedConfig = parseJsonSafe(shop?.deliveryConfigJson, {});
  const paymentConfig = normalizePaymentConfig(parsedConfig?.paymentConfig);

  const paymentsByOrder = new Map();
  for (const p of data?.salePayments || []) {
    const list = paymentsByOrder.get(p.saleOrderId) || [];
    list.push(p);
    paymentsByOrder.set(p.saleOrderId, list);
  }

  const paymentScope = resolveEffectiveBranchScope(session);
  if (!paymentScope.ok) return paymentScope;
  const transactions = [...(data?.saleOrders || [])]
    .filter(o => !paymentScope.restrictToAuthorized || paymentScope.authorizedBranchIds.includes(o.branchId))
    .sort((a, b) =>
      String(b.soldAt || b.createdAt || "").localeCompare(String(a.soldAt || a.createdAt || ""))
    )
    .map((o) => {
      const orderPayments = paymentsByOrder.get(o.id) || [];
      const latestPayment = orderPayments[0] || null;
      const totalAmount = Number(o.totalAmount || 0);
      const paidAmount = Number(o.paidAmount || 0);
      const refundedAmount = Number(o.refundedAmount || 0);
      const paymentStatus = String(o.paymentStatus || "PENDING").toUpperCase();
      const refundStatus =
        refundedAmount >= totalAmount && totalAmount > 0
          ? "PROCESSED"
          : refundedAmount > 0
            ? "PROCESSED"
            : paymentStatus === "REFUNDED"
              ? "PROCESSED"
              : "NONE";
      const method = latestPayment?.paymentMethod || (paymentStatus === "PENDING" ? "COD" : "MOCK_SANDBOX");
      const referenceNumber = latestPayment?.referenceNumber || null;
      const isMock =
        method === "MOCK_SANDBOX" ||
        String(referenceNumber || "").startsWith("MOCK-");

      return {
        saleOrderId: o.id,
        orderNumber: o.invoiceNumber || o.saleNumber,
        customerName: o.customerName || o.customerPhone || "Online Customer",
        customerPhone: o.customerPhone || "",
        totalAmount,
        paidAmount,
        refundedAmount,
        paymentStatus,
        refundStatus,
        fulfillmentStatus: o.fulfillmentStatus || "PENDING",
        paymentMethod: method,
        referenceNumber,
        isMock,
        paidAt: latestPayment?.paidAt || o.soldAt || o.createdAt,
      };
    });

  const summary = {
    totalOrders: transactions.length,
    paidAmount: Math.round(transactions.reduce((s, t) => s + t.paidAmount, 0) * 100) / 100,
    pendingCount: transactions.filter((t) => t.paymentStatus === "PENDING").length,
    failedCount: transactions.filter((t) => t.paymentStatus === "FAILED").length,
    refundedAmount: Math.round(transactions.reduce((s, t) => s + t.refundedAmount, 0) * 100) / 100,
  };

  return {
    ok: true,
    status: 200,
    data: {
      paymentConfig,
      summary,
      transactions,
    },
  };
}

export async function updateOnlineOrderPaymentStatus(session, saleId, body) {
  if (!session?.authenticated || !session?.business?.id) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Authentication required." };
  }
  const permissions = getShopPermissionsForSession(session);
  const requestedStatus = String(body?.paymentStatus || "").trim().toUpperCase();
  const isRefund = ["REFUNDED", "PARTIALLY_REFUNDED"].includes(requestedStatus);
  if (isRefund ? !permissions.canApproveRefunds : !permissions.canManagePayments) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Payment or refund permission required." };
  }
  if (!isValidUuid(saleId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid saleId." };
  }
  const businessId = session?.business?.id;
  const paymentStatus = String(body?.paymentStatus || "")
    .trim()
    .toUpperCase();
  if (!PAYMENT_STATUS_OPTIONS.includes(paymentStatus)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: `paymentStatus must be one of: ${PAYMENT_STATUS_OPTIONS.join(", ")}`,
    };
  }

  const data = await executeAdminGraphql(
    `query GetOnlineOrderForPayment($id: UUID!) {
      saleOrder(id: $id) {
        id
        businessId
        branchId
        transactionType
        invoiceNumber
        saleNumber
        totalAmount
        paidAmount
        refundedAmount
        paymentStatus
      }
    }`,
    { id: saleId }
  );
  const order = data?.saleOrder;
  if (!order) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Order not found." };
  }
  if (order.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Access denied." };
  }
  if (order.transactionType !== "ONLINE_SHOP") {
    return {
      ok: false,
      status: 422,
      code: "INVALID_ORDER_TYPE",
      message: "Payment updates here apply only to ONLINE_SHOP orders.",
    };
  }

  const totalAmount = Number(order.totalAmount || 0);
  const scope = resolveEffectiveBranchScope(session);
  if (!scope.ok) return scope;
  if (scope.restrictToAuthorized && !scope.authorizedBranchIds.includes(order.branchId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Order is outside your branch scope." };
  }
  let nextPaidAmount = Number(order.paidAmount || 0);
  let nextRefundedAmount = Number(order.refundedAmount || 0);

  if (!isRefund && (nextRefundedAmount > 0 || order.paymentStatus === "PAID")) {
    return { ok: false, status: 409, code: "INVALID_TRANSITION", message: "Settled payments cannot be reset or processed again." };
  }

  if (paymentStatus === "PAID") {
    nextPaidAmount = totalAmount;
  } else if (paymentStatus === "REFUNDED") {
    nextRefundedAmount = Math.min(totalAmount, nextPaidAmount);
  } else if (paymentStatus === "PARTIALLY_REFUNDED") {
    const reqRefund = Number(body?.refundedAmount ?? 0);
    if (!Number.isFinite(reqRefund) || reqRefund <= 0 || reqRefund > totalAmount) {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Partial refund amount must be greater than 0 and at most the order total.",
      };
    }
    nextRefundedAmount = Math.round(reqRefund * 100) / 100;
  }

  if (isRefund && (nextRefundedAmount <= Number(order.refundedAmount || 0) ||
    nextRefundedAmount > Math.min(totalAmount, nextPaidAmount) ||
    (paymentStatus === "PARTIALLY_REFUNDED" && nextRefundedAmount >= nextPaidAmount))) {
    return { ok: false, status: 422, code: "INVALID_REFUND", message: "Cumulative refund must increase and cannot exceed the collected payment. Use REFUNDED for a full refund." };
  }

  await executeAdminGraphql(
    `mutation CommitOnlinePayment($id: UUID!, $businessId: UUID!, $actor: UUID,
      $previousPaid: Float!, $previousRefund: Float!, $previousStatus: String!,
      $paymentStatus: String!, $paidAmount: Float!, $refundedAmount: Float!,
      $summary: String!, $reference: String!, $delta: Float!) @transaction {
      saleOrder_updateMany(where: {id: {eq: $id}, businessId: {eq: $businessId},
        paidAmount: {eq: $previousPaid}, refundedAmount: {eq: $previousRefund}, paymentStatus: {eq: $previousStatus}},
        data: {paymentStatus: $paymentStatus, paidAmount: $paidAmount, refundedAmount: $refundedAmount, updatedAt_expr: "request.time"})
        @check(expr: "this == 1", message: "Payment changed. Reload before retrying.")
      salePayment_insert(data: {businessId: $businessId, saleOrderId: $id, recordedByUserId: $actor,
        amount: $delta, paymentMethod: "MOCK_SANDBOX", referenceNumber: $reference})
      platformAuditLog_insert(data: {actorUserId: $actor, action: "ONLINE_ORDER_PAYMENT_UPDATED",
        targetType: "SALE_ORDER", targetId: $id, summary: $summary})
    }`, {
      id: saleId, businessId, actor: session.user.id,
      previousPaid: Number(order.paidAmount || 0), previousRefund: Number(order.refundedAmount || 0),
      previousStatus: order.paymentStatus, paymentStatus, paidAmount: nextPaidAmount,
      refundedAmount: nextRefundedAmount,
      summary: "Online payment " + order.paymentStatus + " -> " + paymentStatus,
      reference: generateMockTransactionReference(isRefund ? "MOCK-REFUND" : "MOCK-ADMIN"),
      delta: isRefund ? -(nextRefundedAmount - Number(order.refundedAmount || 0)) : nextPaidAmount - Number(order.paidAmount || 0),
    }
  );

  return {
    ok: true,
    status: 200,
    data: {
      id: saleId,
      paymentStatus,
      paidAmount: nextPaidAmount,
      refundedAmount: nextRefundedAmount,
    },
  };
}

export async function listStorefrontCouponsForBusiness(businessId) {
  const data = await executeAdminGraphql(
    `query GetShopCouponsContext($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        deliveryConfigJson
      }
      products(where: { businessId: { eq: $businessId } }, limit: 1000) {
        id
        name
        sku
        isActive
      }
      productCategories(where: { businessId: { eq: $businessId } }) {
        id
        name
        isActive
      }
    }`,
    { businessId }
  );

  const shop = data?.onlineShops?.[0] || null;
  const parsedConfig = parseJsonSafe(shop?.deliveryConfigJson, {});
  const coupons = normalizeStoreCoupons(parsedConfig?.storeCoupons);
  const redemptions = normalizeCouponRedemptions(parsedConfig?.storeCouponRedemptions).sort((a, b) =>
    String(b.redeemedAt || "").localeCompare(String(a.redeemedAt || ""))
  );

  return {
    hasStore: Boolean(shop?.id),
    coupons,
    redemptions,
    products: (data?.products || []).filter((p) => p.isActive !== false),
    categories: (data?.productCategories || []).filter((c) => c.isActive !== false),
  };
}

export async function upsertStorefrontCoupon(session, body, couponId = null) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store in Store Configuration before managing coupons.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingCoupons = normalizeStoreCoupons(existingConfig?.storeCoupons);
  const targetId = couponId || (body?.id ? String(body.id).trim() : null);
  const existingCoupon = targetId ? existingCoupons.find((c) => c.id === targetId) : null;

  if (targetId && !existingCoupon) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Coupon not found.",
    };
  }

  const validated = validateCouponPayload(body, existingCoupons, existingCoupon?.id || null);
  if (!validated.ok) {
    return validated;
  }

  const nowIso = new Date().toISOString();
  const nextCoupon = {
    id: existingCoupon ? existingCoupon.id : crypto.randomUUID(),
    ...validated.data,
    usedCount: existingCoupon?.usedCount || 0,
    createdAt: existingCoupon?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  const nextCoupons = existingCoupon
    ? existingCoupons.map((c) => (c.id === existingCoupon.id ? nextCoupon : c))
    : [nextCoupon, ...existingCoupons];

  await executeAdminGraphql(
    `mutation UpdateOnlineShopCoupons(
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
      id: existingShop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        storeCoupons: nextCoupons,
      }),
      updatedAt: nowIso,
    }
  );

  return {
    ok: true,
    status: existingCoupon ? 200 : 201,
    data: {
      coupon: nextCoupon,
      ...(await listStorefrontCouponsForBusiness(businessId)),
    },
  };
}

export async function deleteStorefrontCoupon(session, couponId) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Online store not found." };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingCoupons = normalizeStoreCoupons(existingConfig?.storeCoupons);
  const target = existingCoupons.find((c) => c.id === String(couponId || "").trim());
  if (!target) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Coupon not found." };
  }

  const nextCoupons = existingCoupons.filter((c) => c.id !== target.id);
  await executeAdminGraphql(
    `mutation DeleteOnlineShopCoupon(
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
      id: existingShop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        storeCoupons: nextCoupons,
      }),
      updatedAt: new Date().toISOString(),
    }
  );

  return {
    ok: true,
    status: 200,
    data: {
      deletedId: target.id,
      ...(await listStorefrontCouponsForBusiness(businessId)),
    },
  };
}

export async function listStorefrontOffersForBusiness(businessId) {
  const data = await executeAdminGraphql(
    `query GetShopOffersContext($businessId: UUID!) {
      onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
        id
        deliveryConfigJson
      }
      products(where: { businessId: { eq: $businessId } }, limit: 1000) {
        id
        name
        sku
        isActive
      }
      productCategories(where: { businessId: { eq: $businessId } }) {
        id
        name
        isActive
      }
    }`,
    { businessId }
  );

  const shop = data?.onlineShops?.[0] || null;
  const parsedConfig = parseJsonSafe(shop?.deliveryConfigJson, {});
  const offers = normalizeStoreOffers(parsedConfig?.storeOffers);

  return {
    hasStore: Boolean(shop?.id),
    offers,
    products: (data?.products || []).filter((p) => p.isActive !== false),
    categories: (data?.productCategories || []).filter((c) => c.isActive !== false),
  };
}

export async function upsertStorefrontOffer(session, body, offerId = null) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const entitlement = await getOnlineShopEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "ENTITLEMENT_REQUIRED",
      message: "Your current subscription plan does not include the Online Shop feature.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store in Store Configuration before managing offers.",
    };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingOffers = normalizeStoreOffers(existingConfig?.storeOffers);
  const targetId = offerId || (body?.id ? String(body.id).trim() : null);
  const existingOffer = targetId ? existingOffers.find((o) => o.id === targetId) : null;

  if (targetId && !existingOffer) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Offer not found." };
  }

  const validated = validateOfferPayload(body);
  if (!validated.ok) return validated;

  const nowIso = new Date().toISOString();
  const nextOffer = {
    id: existingOffer ? existingOffer.id : crypto.randomUUID(),
    ...validated.data,
    redemptionCount: existingOffer?.redemptionCount || 0,
    totalDiscountGiven: existingOffer?.totalDiscountGiven || 0,
    createdAt: existingOffer?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  const nextOffers = existingOffer
    ? existingOffers.map((o) => (o.id === existingOffer.id ? nextOffer : o))
    : [...existingOffers, nextOffer];

  await executeAdminGraphql(
    `mutation UpdateOnlineShopOffers(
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
      id: existingShop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        storeOffers: nextOffers,
      }),
      updatedAt: nowIso,
    }
  );

  return {
    ok: true,
    status: existingOffer ? 200 : 201,
    data: {
      offer: nextOffer,
      ...(await listStorefrontOffersForBusiness(businessId)),
    },
  };
}

export async function deleteStorefrontOffer(session, offerId) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }

  const existingShop = await getExistingShopForPages(businessId);
  if (!existingShop) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Online store not found." };
  }

  const existingConfig = parseJsonSafe(existingShop.deliveryConfigJson, {});
  const existingOffers = normalizeStoreOffers(existingConfig?.storeOffers);
  const target = existingOffers.find((o) => o.id === String(offerId || "").trim());
  if (!target) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Offer not found." };
  }

  const nextOffers = existingOffers.filter((o) => o.id !== target.id);
  await executeAdminGraphql(
    `mutation DeleteOnlineShopOffer(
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
      id: existingShop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        storeOffers: nextOffers,
      }),
      updatedAt: new Date().toISOString(),
    }
  );

  return {
    ok: true,
    status: 200,
    data: {
      deletedId: target.id,
      ...(await listStorefrontOffersForBusiness(businessId)),
    },
  };
}

export async function getStorefrontNotificationsOverview(session) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }
  const shop = await getExistingShopForPages(businessId);
  const parsed = parseJsonSafe(shop?.deliveryConfigJson, {});
  const notificationConfig = normalizeNotificationConfig(parsed?.notificationConfig);
  const deliveryLogs = Array.isArray(parsed?.notificationLogs)
    ? parsed.notificationLogs.slice(0, 50)
    : [];

  return {
    ok: true,
    status: 200,
    data: {
      hasStore: Boolean(shop?.id),
      notificationConfig,
      deliveryLogs,
    },
  };
}

export async function updateStorefrontNotificationConfig(session, body) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }
  const shop = await getExistingShopForPages(businessId);
  if (!shop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store in Store Configuration first.",
    };
  }

  const validated = validateNotificationConfigPayload(body?.notificationConfig || body || {});
  const existingConfig = parseJsonSafe(shop.deliveryConfigJson, {});
  await executeAdminGraphql(
    `mutation UpdateOnlineShopNotifications(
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
      id: shop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        notificationConfig: validated.data,
      }),
      updatedAt: new Date().toISOString(),
    }
  );

  return getStorefrontNotificationsOverview(session);
}

// ============================================================================
// STOREFRONT ENQUIRY MANAGEMENT
// ============================================================================

async function getBusinessStaffAndProducts(businessId) {
  const res = await executeAdminGraphql(
    `query GetEnquiryContext($businessId: UUID!) {
      businessUsers(where: { businessId: { eq: $businessId }, isActive: { eq: true } }, limit: 100) {
        user {
          id
          fullName
          email
        }
        role {
          name
        }
      }
      products(where: { businessId: { eq: $businessId }, isActive: { eq: true } }, limit: 100) {
        id
        name
        sku
      }
    }`,
    { businessId }
  );
  const staff = (res?.businessUsers || [])
    .filter((bu) => bu?.user?.id)
    .map((bu) => ({
      id: bu.user.id,
      name: bu.user.fullName || bu.user.email || "Staff",
      role: bu.role?.name || "Staff",
    }));
  const products = (res?.products || []).map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku || "",
  }));
  return { staff, products };
}

async function saveStoreEnquiriesConfig(shopId, deliveryConfig, enquiries) {
  const nextConfig = {
    ...deliveryConfig,
    storeEnquiries: enquiries,
  };
  await executeAdminGraphql(
    `mutation UpdateShopEnquiries($id: UUID!, $deliveryConfigJson: String!) {
      onlineShop_update(key: { id: $id }, data: { deliveryConfigJson: $deliveryConfigJson }) {
        id
      }
    }`,
    {
      id: shopId,
      deliveryConfigJson: JSON.stringify(nextConfig),
    }
  );
}

export async function getStorefrontEnquiriesOverview(session) {
  const businessId = session?.business?.id;
  if (!businessId) throw new Error("Business context missing.");
  const shop = await getExistingShopForPages(businessId);
  if (!shop) {
    return {
      shopConfigured: false,
      enquiries: [],
      staff: [],
      products: [],
      summary: { total: 0, newCount: 0, inProgressCount: 0, convertedCount: 0 },
    };
  }
  const deliveryConfig = parseJsonSafe(shop.deliveryConfigJson, {});
  const enquiries = normalizeStoreEnquiries(deliveryConfig?.storeEnquiries);
  const { staff, products } = await getBusinessStaffAndProducts(businessId);

  return {
    shopConfigured: true,
    enquiries,
    staff,
    products,
    summary: {
      total: enquiries.length,
      newCount: enquiries.filter((e) => e.status === "NEW").length,
      inProgressCount: enquiries.filter((e) => e.status === "IN_PROGRESS" || e.status === "WAITING_CUSTOMER").length,
      convertedCount: enquiries.filter((e) => e.status === "CONVERTED" || Boolean(e.convertedCustomerId)).length,
    },
  };
}

export async function createStorefrontEnquiry(businessId, body, actorUserId = null) {
  if (!businessId) throw new Error("Business context missing.");
  const shop = await getExistingShopForPages(businessId);
  if (!shop) {
    const err = new Error("Storefront is not configured for this business.");
    err.status = 404;
    err.code = "SHOP_NOT_FOUND";
    throw err;
  }
  const validated = validateEnquiryCreatePayload(body);
  if (!validated.ok) {
    const err = new Error(validated.message);
    err.status = validated.status;
    err.code = validated.code;
    err.fieldErrors = validated.fieldErrors;
    throw err;
  }

  const deliveryConfig = parseJsonSafe(shop.deliveryConfigJson, {});
  const existing = normalizeStoreEnquiries(deliveryConfig?.storeEnquiries);
  const now = new Date().toISOString();
  const newEnquiry = {
    id: crypto.randomUUID(),
    ...validated.data,
    status: "NEW",
    assignedToUserId: null,
    assignedToName: "",
    internalNotes: "",
    followUpDate: null,
    convertedCustomerId: null,
    responses: [],
    createdByUserId: actorUserId,
    createdAt: now,
    updatedAt: now,
  };

  const nextEnquiries = [newEnquiry, ...existing];
  await saveStoreEnquiriesConfig(shop.id, deliveryConfig, nextEnquiries);
  return newEnquiry;
}

export async function updateStorefrontEnquiry(session, enquiryId, body) {
  const businessId = session?.business?.id;
  if (!businessId) throw new Error("Business context missing.");
  const shop = await getExistingShopForPages(businessId);
  if (!shop) {
    const err = new Error("Storefront is not configured.");
    err.status = 404;
    throw err;
  }

  const deliveryConfig = parseJsonSafe(shop.deliveryConfigJson, {});
  const enquiries = normalizeStoreEnquiries(deliveryConfig?.storeEnquiries);
  const idx = enquiries.findIndex((e) => e.id === enquiryId);
  if (idx === -1) {
    const err = new Error("Enquiry not found.");
    err.status = 404;
    err.code = "ENQUIRY_NOT_FOUND";
    throw err;
  }

  const current = enquiries[idx];
  const now = new Date().toISOString();

  let nextStatus = current.status;
  if (body?.status !== undefined) {
    const candidate = String(body.status).trim().toUpperCase();
    if (!ENQUIRY_STATUSES.includes(candidate)) {
      const err = new Error("Invalid enquiry status.");
      err.status = 400;
      throw err;
    }
    nextStatus = candidate;
  }

  let assignedToUserId = current.assignedToUserId;
  let assignedToName = current.assignedToName;
  if (body?.assignedToUserId !== undefined) {
    const uid = body.assignedToUserId ? String(body.assignedToUserId).trim() : null;
    if (!uid) {
      assignedToUserId = null;
      assignedToName = "";
    } else {
      const { staff } = await getBusinessStaffAndProducts(businessId);
      const member = staff.find((s) => s.id === uid);
      assignedToUserId = uid;
      assignedToName = member ? member.name : String(body?.assignedToName || "Staff").trim();
    }
  }

  const nextResponses = Array.isArray(current.responses) ? [...current.responses] : [];
  if (body?.responseMessage && String(body.responseMessage).trim()) {
    nextResponses.push({
      id: crypto.randomUUID(),
      message: String(body.responseMessage).trim().slice(0, 2000),
      channel: String(body.responseChannel || "INTERNAL").trim().toUpperCase(),
      authorName: session?.user?.fullName || session?.user?.email || "Staff",
      createdAt: now,
    });
  }

  const updated = {
    ...current,
    status: nextStatus,
    assignedToUserId,
    assignedToName,
    internalNotes:
      body?.internalNotes !== undefined
        ? String(body.internalNotes || "").trim().slice(0, 2000)
        : current.internalNotes,
    followUpDate:
      body?.followUpDate !== undefined
        ? (body.followUpDate ? String(body.followUpDate).trim().slice(0, 32) : null)
        : current.followUpDate,
    responses: nextResponses,
    updatedAt: now,
  };

  enquiries[idx] = updated;
  await saveStoreEnquiriesConfig(shop.id, deliveryConfig, enquiries);
  return updated;
}

export async function convertEnquiryToCustomer(session, enquiryId) {
  const businessId = session?.business?.id;
  if (!businessId) throw new Error("Business context missing.");
  const shop = await getExistingShopForPages(businessId);
  if (!shop) {
    const err = new Error("Storefront is not configured.");
    err.status = 404;
    throw err;
  }

  const deliveryConfig = parseJsonSafe(shop.deliveryConfigJson, {});
  const enquiries = normalizeStoreEnquiries(deliveryConfig?.storeEnquiries);
  const idx = enquiries.findIndex((e) => e.id === enquiryId);
  if (idx === -1) {
    const err = new Error("Enquiry not found.");
    err.status = 404;
    err.code = "ENQUIRY_NOT_FOUND";
    throw err;
  }

  const current = enquiries[idx];
  if (current.convertedCustomerId) {
    return { enquiry: current, customerId: current.convertedCustomerId, alreadyExisted: true };
  }

  // Check existing CRM customer by (businessId, phone) to prevent duplicates
  const existingCustRes = await executeAdminGraphql(
    `query FindCustomerByPhone($businessId: UUID!, $phone: String!) {
      customers(where: { businessId: { eq: $businessId }, phone: { eq: $phone } }, limit: 1) {
        id
        fullName
        phone
      }
    }`,
    { businessId, phone: current.customerPhone }
  );

  let customerId = existingCustRes?.customers?.[0]?.id || null;
  let alreadyExisted = Boolean(customerId);

  if (!customerId) {
    customerId = crypto.randomUUID();
    await executeAdminGraphql(
      `mutation CreateCustomerFromEnquiry($id: UUID!, $businessId: UUID!, $fullName: String!, $phone: String!, $email: String) {
        customer_insert(data: {
          id: $id,
          businessId: $businessId,
          fullName: $fullName,
          phone: $phone,
          email: $email,
          isActive: true
        })
      }`,
      {
        id: customerId,
        businessId,
        fullName: current.customerName,
        phone: current.customerPhone,
        email: current.customerEmail || null,
      }
    );
  }

  const now = new Date().toISOString();
  const updated = {
    ...current,
    status: "CONVERTED",
    convertedCustomerId: customerId,
    updatedAt: now,
  };
  enquiries[idx] = updated;
  await saveStoreEnquiriesConfig(shop.id, deliveryConfig, enquiries);

  return { enquiry: updated, customerId, alreadyExisted };
}

export async function triggerOrRetryStorefrontNotification(session, body) {
  const businessId = session?.business?.id;
  if (!businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "No active business context associated with this account.",
    };
  }
  const shop = await getExistingShopForPages(businessId);
  if (!shop) {
    return {
      ok: false,
      status: 422,
      code: "STORE_NOT_CREATED",
      message: "Please create your online store first.",
    };
  }

  const existingConfig = parseJsonSafe(shop.deliveryConfigJson, {});
  const notifCfg = normalizeNotificationConfig(existingConfig?.notificationConfig);
  const logs = Array.isArray(existingConfig?.notificationLogs)
    ? [...existingConfig.notificationLogs]
    : [];

  const nowIso = new Date().toISOString();
  if (body?.retryLogId) {
    const idx = logs.findIndex((l) => l.id === body.retryLogId);
    if (idx === -1) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Notification log not found." };
    }
    const targetLog = logs[idx];
    const maxRetries = notifCfg.preferences.maxRetries ?? 3;
    if ((targetLog.retryCount || 0) >= maxRetries) {
      return {
        ok: false,
        status: 422,
        code: "MAX_RETRIES_REACHED",
        message: `Maximum retry limit (${maxRetries}) reached for this notification.`,
      };
    }
    const dispatch = simulateChannelDispatch({
      channel: targetLog.channel,
      recipient: targetLog.recipient,
      subject: targetLog.subject,
      body: targetLog.preview,
    });
    logs[idx] = {
      ...targetLog,
      status: dispatch.status,
      retryCount: (targetLog.retryCount || 0) + 1,
      lastAttemptAt: nowIso,
    };
  } else {
    const eventId = String(body?.eventId || "NEW_ORDER").trim().toUpperCase();
    const channel = String(body?.channel || "EMAIL").trim().toUpperCase();
    const evCfg = notifCfg.events[eventId];
    if (!evCfg) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid eventId." };
    }
    const subject = renderNotificationTemplate(evCfg.subject, {
      orderNumber: "ONL-TEST-1001",
      customerName: "Test Customer",
      shopName: shop.shopName,
      amount: "â‚¹499.00",
      status: "CONFIRMED",
    });
    const renderedBody = renderNotificationTemplate(evCfg.templateBody, {
      orderNumber: "ONL-TEST-1001",
      customerName: "Test Customer",
      shopName: shop.shopName,
      amount: "â‚¹499.00",
      status: "CONFIRMED",
      message: "Sample enquiry response.",
    });
    const dispatch = simulateChannelDispatch({
      channel,
      recipient: body?.recipient || "customer@example.com",
      subject,
      body: renderedBody,
    });
    logs.unshift({
      id: crypto.randomUUID(),
      eventId,
      channel,
      recipient: body?.recipient || "customer@example.com",
      subject,
      preview: renderedBody.slice(0, 140),
      status: dispatch.status,
      retryCount: 0,
      lastAttemptAt: nowIso,
    });
  }

  await executeAdminGraphql(
    `mutation SaveNotificationLogs($id: UUID!, $deliveryConfigJson: String!, $updatedAt: Timestamp!) {
      onlineShop_update(
        id: $id
        data: { deliveryConfigJson: $deliveryConfigJson, updatedAt: $updatedAt }
      )
    }`,
    {
      id: shop.id,
      deliveryConfigJson: JSON.stringify({
        ...existingConfig,
        notificationLogs: logs.slice(0, 50),
      }),
      updatedAt: nowIso,
    }
  );

  await emitBusinessNotifications({
    businessId,
    type: "BUSINESS",
    title: "Storefront notification queued",
    message: `Simulated ${body?.eventId || "notification"} dispatch recorded.`,
    referenceType: "ONLINE_SHOP",
    referenceId: businessId,
    actionUrl: "/dashboard/shop",
  }).catch(() => null);

  return getStorefrontNotificationsOverview(session);
}
