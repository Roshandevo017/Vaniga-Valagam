import { normalizeBranchCoordinates } from "@/lib/shop/location";
import { resolveMissingBranchCoordinates } from "@/lib/shop/branch-coordinates";
import { normalizeOnlineShopSpecs } from "@/lib/shop/specs";
import { resolveStoreTypeId } from "@/lib/shop/store-types";
import { commitOnlineCheckout } from "./checkout-commit";
import crypto from "crypto";
import { calculateServerBilling } from "@/lib/billing/billingService";
import { listGstRegistrationsForBusiness } from "@/lib/business/gstService";
import { normalizeOperationalSettings } from "./operational-settings";
import { resolveStoreCustomer } from "./customer-identity";
import { cache } from "react";
import { DEFAULT_STORE_DESIGN, mergeStoreDesign } from "@/lib/business-theme/config";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getOnlineShopEntitlement } from "@/lib/shop/entitlement";
import {
  isBannerCurrentlyLive,
  normalizeCarouselSettings,
  normalizeStoreBanners,
} from "@/lib/shop/banners";
import { mergeCategoriesWithStorefrontMeta } from "@/lib/shop/categories";
import { normalizeStorePages } from "@/lib/shop/pages";
import { normalizeStoreSeo } from "@/lib/shop/seo";
import {
  normalizeShippingConfig,
  resolveShippingQuote,
} from "@/lib/shop/shipping";
import {
  normalizePaymentConfig,
  processMockPayment,
} from "@/lib/shop/payments";
import {
  evaluateStorefrontCoupon,
  normalizeCouponRedemptions,
  normalizeStoreCoupons,
} from "@/lib/shop/coupons";
import {
  normalizeStoreProductMetaMap,
  parseVariantsSafe,
} from "@/lib/shop/products";

function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function normalizePhone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "").trim();
}

function generateOrderNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `ONL-${y}${m}${d}-${rand}`;
}

export const getPublicShopBySlug = cache(async function getPublicShopBySlug(
  businessSlug,
  branchSlug = null,
  discovery = false
) {
  const slug = String(businessSlug || "").trim().toLowerCase();
  if (!slug) {
    return { ok: false, status: 404, error: "Shop not found." };
  }

  let shopRes;
  try {
    shopRes = await executeAdminGraphql(
      `query PublicShopBySlug($slug: String!) {
        onlineShops(where: { slug: { eq: $slug } }, limit: 1) {
          id
          businessId
          isEnabled
          isPublished
          shopName
          slug
          logoUrl
          bannerUrl
          fulfillmentBranchId
          deliveryConfigJson
          business {
            id
            name
            businessType
            isActive
            logoUrl
            phone
            email
            addressLine1
            postalCode
            operatingHours
            city
            state
            currency
          }
        }
      }`,
      { slug }
    );
  } catch (err) {
    console.error("PublicShopBySlug query failed:", err);
    return { ok: false, status: 500, error: "Unable to load shop." };
  }

  const shop = shopRes?.onlineShops?.[0];
  if (!shop || !shop.isEnabled || !shop.isPublished || !shop.business?.isActive) {
    return { ok: false, status: 404, error: "Online shop is not available." };
  }

  let entitlement;
  try {
    entitlement = await getOnlineShopEntitlement(shop.businessId);
  } catch (err) {
    console.error("Entitlement check failed:", err);
    return { ok: false, status: 500, error: "Unable to verify shop availability." };
  }
  if (!entitlement.allowed) {
    return { ok: false, status: 403, error: "Online shop is currently unavailable." };
  }

  // Read in batches for the cross-store catalogue.
  async function loadPageSet(document, field, size) {
    const rows = [];
    let first;
    for (;;) {
      const page = await executeAdminGraphql(document, { businessId: shop.businessId, offset: rows.length });
      first ||= page;
      const batch = page[field] || [];
      rows.push(...batch);
      if (batch.length < size) return { ...first, [field]: rows };
    }
  }
  let productsRes, inventoryRes, categoriesRes;
  try {
    [productsRes, inventoryRes, categoriesRes] = await Promise.all([
      discovery ? loadPageSet(
        `query PublicShopProducts($businessId: UUID!, $offset: Int!) {
          products(
            where: {
              businessId: { eq: $businessId }
              isActive: { eq: true }
              isPublished: { eq: true }
            }
            orderBy: [{id: ASC}], offset: $offset, limit: 500
          ) {
            id
            name
            sku
            brand
            createdAt
            categoryId
            category { id name }
            description
            sellingPrice
            taxRate
            taxInclusive
            hsnCode
            unit
            productType
            variantsJson
            imageUrl
            isActive
            publishedAt
          }
        }`,
        "products", 500
      ) : executeAdminGraphql(
        `query PublicShopProducts($businessId: UUID!) {
          products(
            where: {
              businessId: { eq: $businessId }
              isActive: { eq: true }
              isPublished: { eq: true }
            }
            limit: 500
          ) {
            id
            name
            sku
            brand
            createdAt
            categoryId
            category { id name }
            description
            sellingPrice
            taxRate
            taxInclusive
            hsnCode
            unit
            productType
            variantsJson
            imageUrl
            isActive
            publishedAt
          }
        }`,
        { businessId: shop.businessId }
      ),
      discovery ? loadPageSet(
        `query PublicShopInventory($businessId: UUID!, $offset: Int!) {
          inventoryItems(where: { businessId: { eq: $businessId } }, orderBy: [{id: ASC}], offset: $offset, limit: 1000) {
            productId
            branchId
            quantityOnHand
            reservedQuantity
            reorderLevel
          }
          branches(where: { businessId: { eq: $businessId }, isActive: { eq: true } }, limit: 500) {
            id
            name
            code
            phone
            addressLine1
            city
            state
            postalCode
            country
            operatingHours
          }
        }`,
        "inventoryItems", 1000
      ) : executeAdminGraphql(
        `query PublicShopInventory($businessId: UUID!) {
          inventoryItems(where: { businessId: { eq: $businessId } }, limit: 1000) {
            productId
            branchId
            quantityOnHand
            reservedQuantity
            reorderLevel
          }
          branches(where: { businessId: { eq: $businessId }, isActive: { eq: true } }, limit: 500) {
            id
            name
            code
            phone
            addressLine1
            city
            state
            postalCode
            country
            operatingHours
          }
        }`,
        { businessId: shop.businessId }
      ),
      executeAdminGraphql(
        `query PublicShopCategories($businessId: UUID!) {
          productCategories(
            where: {
              businessId: { eq: $businessId }
              isActive: { eq: true }
            }
          ) {
            id
            businessId
            name
            description
            isActive
          }
        }`,
        { businessId: shop.businessId }
      ),
    ]);
  } catch (err) {
    console.error("PublicShopProducts/Inventory query failed:", err);
    return { ok: false, status: 500, error: "Unable to load products." };
  }

  const activeBranches = inventoryRes?.branches || [];
  const normalizedBranchSlug = String(branchSlug || "").trim().toLowerCase();
  let selectedBranch = null;
  if (normalizedBranchSlug) {
    selectedBranch =
      activeBranches.find((b) => {
        const codeSlug = String(b.code || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        const nameSlug = String(b.name || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        return (
          b.id.toLowerCase() === normalizedBranchSlug ||
          codeSlug === normalizedBranchSlug ||
          nameSlug === normalizedBranchSlug
        );
      }) || null;
    if (!selectedBranch) {
      // Gracefully fall back to the default active branch if the requested branch is inactive/unavailable
      selectedBranch =
        (shop.fulfillmentBranchId &&
          activeBranches.find((b) => b.id === shop.fulfillmentBranchId)) ||
        activeBranches[0] ||
        null;
    }
  } else if (shop.fulfillmentBranchId) {
    selectedBranch = activeBranches.find((b) => b.id === shop.fulfillmentBranchId) || null;
  }

  const effectiveBranchId = selectedBranch?.id || shop.fulfillmentBranchId || null;

  const parsedConfig = parseJsonSafe(shop.deliveryConfigJson, {});
  const operations = normalizeOperationalSettings(parsedConfig.operations);
  if (operations.maintenanceMode) return { ok: false, status: 503, error: "This store is temporarily under maintenance." };
  const storeProductMetaMap = normalizeStoreProductMetaMap(parsedConfig?.storeProducts);
  const storeType = resolveStoreTypeId(shop.business?.businessType);

  const branchCoordinatesMap = await resolveMissingBranchCoordinates({
    shopId: shop.id,
    shopSlug: shop.slug,
    existingConfig: parsedConfig,
    branches: activeBranches,
  });
  const publicBranches = activeBranches.map((b) => ({
    id: b.id,
    name: b.name,
    code: b.code || "",
    phone: b.phone || "",
    addressLine1: b.addressLine1 || "",
    city: b.city || "",
    state: b.state || "",
    postalCode: b.postalCode || "",
    country: b.country || shop.business?.country || "IN",
    operatingHours: b.operatingHours || "",
    isMainBranch: b.id === shop.fulfillmentBranchId,
    coordinates: normalizeBranchCoordinates(branchCoordinatesMap[b.id]),
    hasCoordinates: Boolean(normalizeBranchCoordinates(branchCoordinatesMap[b.id])),
  }));

  const stockByProduct = new Map();
  const reorderByProduct = new Map();
  const inventoryByProductAndBranch = new Map();

  for (const inv of inventoryRes?.inventoryItems || []) {
    const available = Math.max(0, Number(inv.quantityOnHand || 0) - Number(inv.reservedQuantity || 0));
    const reorderLevel = Number(inv.reorderLevel || 0);
    const threshold = reorderLevel > 0 ? reorderLevel : 5;

    inventoryByProductAndBranch.set(`${inv.productId}:${inv.branchId}`, {
      available,
      threshold,
    });

    if (effectiveBranchId && inv.branchId !== effectiveBranchId) {
      continue;
    }
    stockByProduct.set(inv.productId, (stockByProduct.get(inv.productId) || 0) + available);
    reorderByProduct.set(inv.productId, threshold);
  }

  const products = (productsRes?.products || [])
    .map((p) => {
      const availableStock = stockByProduct.get(p.id) || 0;
      const reorderLevel = reorderByProduct.get(p.id) ?? 5;
      const meta = storeProductMetaMap[p.id] || null;
      if (meta?.onlineVisibility === "HIDDEN") return null;
      if (meta?.availabilityMode === "MARK_UNAVAILABLE") return null;

      const baseSellingPrice = Number(p.sellingPrice || 0);
      const effectiveSellingPrice =
        meta?.onlineSellingPrice !== null && meta?.onlineSellingPrice !== undefined
          ? meta.onlineSellingPrice
          : baseSellingPrice;
      const allowBackorder = !discovery && meta?.availabilityMode === "ALLOW_BACKORDER";
      const inStock = allowBackorder ? true : availableStock > 0;
      const isLowStock = !allowBackorder && availableStock > 0 && availableStock <= reorderLevel;

      const branchAvailability = publicBranches.map((b) => {
        const record = inventoryByProductAndBranch.get(`${p.id}:${b.id}`);
        const branchAvail = record ? record.available : 0;
        const branchThreshold = record ? record.threshold : 5;
        const branchInStock = allowBackorder ? true : branchAvail > 0;
        const branchLowStock = !allowBackorder && branchAvail > 0 && branchAvail <= branchThreshold;
        const status = !record
          ? allowBackorder
            ? "IN_STOCK"
            : "NOT_STOCKED"
          : branchInStock
            ? branchLowStock
              ? "LOW_STOCK"
              : "IN_STOCK"
            : "OUT_OF_STOCK";

        return {
          branchId: b.id,
          branchName: b.name,
          branchCode: b.code,
          addressLine1: b.addressLine1,
          city: b.city,
          state: b.state,
          postalCode: b.postalCode,
          phone: b.phone,
          operatingHours: b.operatingHours,
          isMainBranch: b.isMainBranch,
          coordinates: b.coordinates,
          availableStock: operations.stockVisibility ? branchAvail : null,
          inStock: branchInStock,
          isLowStock: branchLowStock,
          status,
        };
      });

      const availableAtOtherBranchesCount = branchAvailability.filter(
        (b) => b.branchId !== effectiveBranchId && b.inStock
      ).length;
      const availableAnywhere = allowBackorder || branchAvailability.some((b) => b.inStock);
      const availabilityStatus = inStock
        ? isLowStock
          ? "LOW_STOCK"
          : "IN_STOCK"
        : availableAtOtherBranchesCount > 0
          ? "AVAILABLE_AT_OTHER_BRANCHES"
          : "OUT_OF_STOCK";

      return {
        id: p.id,
        isActive: Boolean(p.isActive),
        name: p.name,
        brand: p.brand || "",
        createdAt: p.createdAt,
        sku: p.sku || "",
        categoryId: p.categoryId || p.category?.id || null,
        category: p.category?.name || "General",
        description: meta?.onlineDescription || p.description || "",
        sellingPrice: effectiveSellingPrice,
        baseSellingPrice,
        gstRate: Number(p.taxRate || 0),
        taxInclusive: Boolean(p.taxInclusive),
        hsnCode: p.hsnCode || null,
        unit: p.unit || "pcs",
        productType: p.productType || "SIMPLE",
        variants: parseVariantsSafe(p.variantsJson),
        attributes: {
          ...(parseVariantsSafe(p.variantsJson)?.[0]?.attributes || {}),
          ...(meta?.attributes || {}),
        },
        imageUrl: p.imageUrl || "",
        galleryImages: meta?.galleryImages || [],
        isFeatured: Boolean(meta?.isFeatured),
        isBestseller: Boolean(meta?.isBestseller),
        seoTitle: meta?.seoTitle || "",
        seoDescription: meta?.seoDescription || "",
        seoKeywords: meta?.seoKeywords || "",
        availabilityMode: meta?.availabilityMode || "TRACK_INVENTORY",
        maxOrderQuantity: meta?.maxOrderQuantity || null,
        inStock: discovery ? availableAnywhere : inStock,
        isLowStock,
        reorderLevel,
        availableStock: operations.stockVisibility ? availableStock : inStock ? 1 : 0,
        publicStockCount: operations.stockVisibility ? availableStock : null,
        availableAtOtherBranchesCount,
        availableAnywhere,
        availabilityStatus,
        branchAvailability,
      };
    })
    .filter(Boolean);
  const deliveryConfig = {
    deliveryFee: Number(parsedConfig?.deliveryFee ?? 0) || 0,
    freeDeliveryAbove:
      parsedConfig?.freeDeliveryAbove !== null &&
      parsedConfig?.freeDeliveryAbove !== undefined &&
      parsedConfig?.freeDeliveryAbove !== ""
        ? Number(parsedConfig.freeDeliveryAbove)
        : null,
    minOrderAmount: Number(parsedConfig?.minOrderAmount ?? 0) || 0,
    estimatedDeliveryText: parsedConfig?.estimatedDeliveryText || "2-4 business days",
  };

  const publishedDesign = parsedConfig?.designConfig?.published
    ? mergeStoreDesign(DEFAULT_STORE_DESIGN, parsedConfig.designConfig.published)
    : mergeStoreDesign(DEFAULT_STORE_DESIGN, {
        branding: {
          logoUrl: shop.logoUrl || shop.business?.logoUrl || "",
        },
      });

  const publishedPages = normalizeStorePages(parsedConfig?.storePages, shop.slug).filter(
    (p) => p.status === "PUBLISHED"
  );
  const navPages = publishedPages
    .filter((p) => p.showInNav)
    .map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      url: p.url,
    }));

  const todayKey = new Date().toISOString().slice(0, 10);
  const productSummaryById = new Map(
    products.map((p) => [
      p.id,
      {
        id: p.id,
        name: p.name,
        brand: p.brand || "",
        category: p.category || "",
        sellingPrice: p.sellingPrice,
        baseSellingPrice: p.baseSellingPrice,
        imageUrl: p.imageUrl || "",
        inStock: p.inStock,
      },
    ])
  );
  const liveBanners = normalizeStoreBanners(parsedConfig?.storeBanners)
    .filter((b) => isBannerCurrentlyLive(b, todayKey))
    .map((b) => ({
      ...b,
      associatedProducts: (b.associatedProductIds || [])
        .map((pid) => productSummaryById.get(pid))
        .filter(Boolean),
    }));
  const publicCategories = mergeCategoriesWithStorefrontMeta(
    categoriesRes?.productCategories || [],
    (productsRes?.products || []).map((p) => ({
      ...p,
      isActive: true,
      isPublished: true,
    })),
    parsedConfig?.storeCategories || {}
  ).filter((c) => c.isActive && c.isVisibleOnStorefront && c.publicationStatus === "PUBLISHED");

  const shippingConfig = normalizeShippingConfig(parsedConfig, effectiveBranchId);
  const pickupBranchIds =
    shippingConfig.pickup.branchIds?.length > 0
      ? new Set(shippingConfig.pickup.branchIds)
      : effectiveBranchId
        ? new Set([effectiveBranchId])
        : new Set(activeBranches.map((b) => b.id));
  const pickupBranches = activeBranches.filter((b) => pickupBranchIds.has(b.id));

  return {
    ok: true,
    status: 200,
    data: {
      shop: {
        id: shop.id,
        businessId: shop.businessId,
        businessType: shop.business?.businessType || "",
        storeType,
        shopName: shop.shopName || shop.business?.name,
        slug: shop.slug,
        tagline: parsedConfig?.tagline || "",
        description: parsedConfig?.description || "",
        logoUrl: publishedDesign.branding?.logoUrl || shop.logoUrl || shop.business?.logoUrl || "",
        faviconUrl: publishedDesign.branding?.faviconUrl || "",
        bannerUrl: shop.bannerUrl || "",
        mainBranchId: shop.fulfillmentBranchId || null,
        fulfillmentBranchId: effectiveBranchId,
        activeBranch: selectedBranch
          ? {
              id: selectedBranch.id,
              name: selectedBranch.name,
              code: selectedBranch.code || "",
              city: selectedBranch.city || "",
              addressLine1: selectedBranch.addressLine1 || "",
            }
          : null,
        branches: publicBranches,
        deliveryConfig,
        operations,
        specs: normalizeOnlineShopSpecs(parsedConfig?.superAdminSpecs, entitlement?.subscription?.features),
        shipping: {
          isShippingEnabled: shippingConfig.isShippingEnabled,
          providerCode: shippingConfig.providerCode,
          methods: shippingConfig.methods.filter((m) => m.isActive),
          pickup: {
            isEnabled: shippingConfig.pickup.isEnabled,
            instructions: shippingConfig.pickup.instructions,
            readyInText: shippingConfig.pickup.readyInText,
            branches: pickupBranches,
          },
          pincodeMode: shippingConfig.pincodeServiceability.mode,
          _config: shippingConfig,
          _branches: activeBranches,
        },
        hasPublishedDesign: Boolean(parsedConfig?.designConfig?.published),
        design: publishedDesign,
        seo: normalizeStoreSeo(parsedConfig?.seoConfig),
        payment: normalizePaymentConfig(parsedConfig?.paymentConfig),
        currency: shop.business?.currency || "INR",
        navPages,
        pages: publishedPages,
        banners: liveBanners,
        carouselSettings: normalizeCarouselSettings(parsedConfig?.bannerCarousel),
        categories: publicCategories,
        contact: {
          phone: parsedConfig?.contactPhone || shop.business?.phone || "",
          email: parsedConfig?.contactEmail || shop.business?.email || "",
          whatsapp: parsedConfig?.contactWhatsapp || parsedConfig?.whatsapp || "",
          address: selectedBranch?.addressLine1 || shop.business?.addressLine1 || "",
          postalCode: selectedBranch?.postalCode || shop.business?.postalCode || "",
          hours: selectedBranch?.operatingHours || shop.business?.operatingHours || "",
          city: selectedBranch?.city || shop.business?.city || "",
          state: selectedBranch?.state || shop.business?.state || "",
        },
        socialLinks:
          parsedConfig?.socialLinks && typeof parsedConfig.socialLinks === "object"
            ? parsedConfig.socialLinks
            : {},
      },
      products,
    },
  };
});

export async function getPublicStorePageBySlug(businessSlug, pageSlug) {
  const normalizedPageSlug = String(pageSlug || "").trim().toLowerCase();
  if (!normalizedPageSlug) {
    return { ok: false, status: 404, error: "Page not found." };
  }
  const result = await getPublicShopBySlug(businessSlug);
  if (!result.ok) return result;
  const page = (result.data.shop.pages || []).find((p) => p.slug === normalizedPageSlug);
  if (!page) {
    return { ok: false, status: 404, error: "Page not found." };
  }
  return {
    ok: true,
    status: 200,
    data: {
      shop: result.data.shop,
      page,
    },
  };
}

export async function getAllPublishedShopsForSitemap() {
  let shopsRes;
  try {
    shopsRes = await executeAdminGraphql(
      `query PublishedShopsForSitemap {
        onlineShops(
          where: {
            _and: [
              { isEnabled: { eq: true } }
              { isPublished: { eq: true } }
            ]
          }
          limit: 500
        ) {
          id
          businessId
          slug
          updatedAt
          deliveryConfigJson
          business {
            id
            isActive
          }
        }
      }`
    );
  } catch (err) {
    console.error("PublishedShopsForSitemap query failed:", err);
    return [];
  }

  const entries = [];
  for (const shop of shopsRes?.onlineShops || []) {
    if (!shop?.slug || !shop?.business?.isActive) continue;
    const parsedConfig = parseJsonSafe(shop.deliveryConfigJson, {});
    const seo = normalizeStoreSeo(parsedConfig?.seoConfig);
    if (!seo.allowIndexing) continue;

    let entitlement;
    try {
      entitlement = await getOnlineShopEntitlement(shop.businessId);
    } catch {
      continue;
    }
    if (!entitlement?.allowed) continue;

    const customBase = seo.canonicalBaseUrl || "";
    entries.push({
      slug: shop.slug,
      customBase,
      updatedAt: shop.updatedAt || new Date().toISOString(),
      seo,
      pages: seo.includePagesInSitemap
        ? normalizeStorePages(parsedConfig?.storePages, shop.slug).filter(
            (p) => p.status === "PUBLISHED" && !p.noIndex
          )
        : [],
      products: [],
    });

    if (seo.includeProductsInSitemap) {
      try {
        const prodRes = await executeAdminGraphql(
          `query SitemapProducts($businessId: UUID!) {
            products(
              where: {
                _and: [
                  { businessId: { eq: $businessId } }
                  { isActive: { eq: true } }
                  { isPublished: { eq: true } }
                ]
              }
              limit: 500
            ) {
              id
              updatedAt
            }
          }`,
          { businessId: shop.businessId }
        );
        const productMeta = normalizeStoreProductMetaMap(parsedConfig?.storeProducts);
        const lastEntry = entries[entries.length - 1];
        lastEntry.products = (prodRes?.products || []).filter((p) => {
          const meta = productMeta[p.id];
          if (meta?.onlineVisibility === "HIDDEN") return false;
          if (meta?.availabilityMode === "MARK_UNAVAILABLE") return false;
          return true;
        });
      } catch {
        // Non-blocking
      }
    }
  }

  return entries;
}

export async function getPublicProductById(businessSlug, productId, branch = null, discovery = false) {
  const result = discovery ? await getPublicShopBySlug(businessSlug, null, true) : await (branch ? getPublicShopBySlug(businessSlug, branch) : getPublicShopBySlug(businessSlug));
  if (!result.ok) return result;
  const product = result.data.products.find((p) => p.id === productId);
  if (!product) {
    return { ok: false, status: 404, error: "Product not found." };
  }
  return {
    ok: true,
    status: 200,
    data: {
      shop: result.data.shop,
      product,
    },
  };
}

export async function processPublicCheckout(businessSlug, payload, session = null) {
  const shopResult = await getPublicShopBySlug(businessSlug, payload?.branch || null);
  if (!shopResult.ok) return shopResult;

  const { shop, products } = shopResult.data;
  const authenticatedCustomer = session?.authenticated ? await resolveStoreCustomer(session, shop.businessId) : null;
  if (shop.specs?.shopping?.allowCart === false) {
    return { ok: false, status: 403, error: "Online ordering is disabled for this storefront." };
  }
  if (!shop.operations.acceptingOrders || (!shop.operations.guestCheckout && !authenticatedCustomer)) return { ok: false, status: 403, error: !shop.operations.acceptingOrders ? "The store is not accepting orders." : "Sign in with a verified customer identity to check out." };
  const branchId = shop.fulfillmentBranchId;
  if (!branchId) {
    return { ok: false, status: 400, error: "Shop fulfillment branch is not configured." };
  }

  const customerName = String(payload?.customerName || "").trim();
  const customerPhone = normalizePhone(payload?.customerPhone);
  const customerEmail = String(payload?.customerEmail || "").trim().toLowerCase() || null;
  const rawDeliveryAddress = payload?.deliveryAddress || {};
  const rawGift = payload?.gift && typeof payload.gift === "object" ? payload.gift : null;
  const isGift = Boolean(rawGift?.isGift);
  const paymentMethod = String(payload?.paymentMethod || "COD").toUpperCase();
  const callerIdempotencyKey = String(payload?.idempotencyKey || "").trim();
  const idempotencyKey = (callerIdempotencyKey || crypto.randomUUID()).slice(0, 80);

  if (!customerName || customerPhone.length < 8) {
    return { ok: false, status: 400, error: "Valid customer name and phone number are required." };
  }

  if (!rawDeliveryAddress?.line1 || !rawDeliveryAddress?.city || !rawDeliveryAddress?.state) {
    return { ok: false, status: 400, error: "Complete delivery address (line1, city, state) is required." };
  }

  if (isGift) {
    if (shop.specs?.customerFeatures?.giftDelivery === false) {
      return { ok: false, status: 403, error: "Gift delivery is not enabled for this storefront." };
    }
    const recipientName = String(rawGift.recipientName || "").trim();
    const recipientPhone = normalizePhone(rawGift.recipientPhone);
    if (recipientName.length < 2 || recipientPhone.length < 8) {
      return { ok: false, status: 400, error: "Gift recipient name and valid mobile number are required." };
    }
  }

  const deliveryAddress = {
    line1: String(rawDeliveryAddress.line1 || "").trim().slice(0, 255),
    line2: String(rawDeliveryAddress.line2 || "").trim().slice(0, 200),
    city: String(rawDeliveryAddress.city || "").trim().slice(0, 100),
    state: String(rawDeliveryAddress.state || "").trim().slice(0, 100),
    pincode: String(rawDeliveryAddress.pincode || "").trim().slice(0, 20),
    country: String(rawDeliveryAddress.country || "India").trim().slice(0, 60) || "India",
    instructions: String(rawDeliveryAddress.instructions || "").trim().slice(0, 500),
    isGift,
    gift: isGift
      ? {
          recipientName: String(rawGift.recipientName || "").trim().slice(0, 120),
          recipientPhone: normalizePhone(rawGift.recipientPhone).slice(0, 30),
          message: String(rawGift.giftMessage || "").trim().slice(0, 300),
          packaging: Boolean(shop.specs?.customerFeatures?.giftPackaging && rawGift.giftPackaging),
          senderName: String(rawGift.senderName || customerName).trim().slice(0, 120),
        }
      : null,
  };

  if (paymentMethod === "MOCK_SANDBOX") {
    const isDevMockAllowed =
      process.env.NODE_ENV === "development" &&
      process.env.ENABLE_MOCK_PAYMENTS === "true" &&
      shop.specs?.payments?.allowMockOnline !== false;
    if (!isDevMockAllowed) {
      return { ok: false, status: 403, error: "Mock payments are disabled in this environment." };
    }
  } else if (paymentMethod === "COD") {
    if (shop.specs?.payments?.allowCod === false) {
      return { ok: false, status: 403, error: "Cash on Delivery is disabled for this storefront." };
    }
  } else {
    return { ok: false, status: 400, error: "Unsupported payment method." };
  }

  const rawItems = Array.isArray(payload?.items) ? payload.items : [];
  if (rawItems.length === 0) {
    return { ok: false, status: 400, error: "Cart is empty." };
  }

  const productMap = new Map(
    products.map((p) => [
      p.id,
      {
        ...p,
        taxRate: Number(p.gstRate || 0),
        taxInclusive: Boolean(p.taxInclusive),
      },
    ])
  );
  const billingItems = [];

  for (const item of rawItems) {
    const product = productMap.get(item.productId);
    const qty = Math.floor(Number(item.quantity || 0));
    if (!product || qty <= 0) {
      return { ok: false, status: 400, error: "Invalid product or quantity in cart." };
    }
    if (product.maxOrderQuantity && qty > product.maxOrderQuantity) {
      return {
        ok: false,
        status: 422,
        error: `Maximum order quantity for ${product.name} is ${product.maxOrderQuantity}.`,
      };
    }
    if (product.availabilityMode !== "ALLOW_BACKORDER" && product.availableStock < qty) {
      return {
        ok: false,
        status: 409,
        error: `Insufficient stock for ${product.name}. Available: ${product.availableStock}`,
      };
    }
    billingItems.push({ productId: product.id, quantity: qty });
  }

  const gstRegistrations = await listGstRegistrationsForBusiness(shop.businessId).catch(() => []);
  const activeBranchObj =
    (shop.shipping?._branches || []).find((b) => b.id === branchId) || null;
  const billing = calculateServerBilling({
    items: billingItems,
    productMap,
    business: {
      id: shop.businessId,
      name: shop.shopName,
      state: shop.contact?.state || "",
    },
    branch: activeBranchObj,
    gstRegistrations,
    transactionType:
      payload?.fulfillmentType === "PICKUP" ? "POS_COUNTER" : "DELIVERY",
    deliveryState: deliveryAddress?.state || shop.contact?.state || "",
    canOverrideDiscounts: false,
  });

  if (!billing.valid) {
    return { ok: false, status: 422, error: billing.message || "Billing calculation failed." };
  }

  const subtotal = Number(billing.taxableValue ?? 0);
  const taxTotal = Number(billing.taxAmount ?? 0);
  const orderTotalBeforeShipping = Number(billing.totalAmount ?? 0);
  const normalizedItems = billing.lines.map((line) => ({
    product: productMap.get(line.productId),
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    gstRate: line.taxRate,
    taxableValue: line.taxableValue,
    taxAmount: line.taxAmount,
    cgstAmount: line.cgstAmount,
    sgstAmount: line.sgstAmount,
    igstAmount: line.igstAmount,
    lineTotal: line.lineTotal,
  }));

  const shippingQuote = resolveShippingQuote({
    shippingConfig: shop.shipping?._config,
    branches: shop.shipping?._branches || [],
    pincode: deliveryAddress?.pincode || "",
    state: deliveryAddress?.state || "",
    orderSubtotal: orderTotalBeforeShipping,
    fulfillmentType: payload?.fulfillmentType || "DELIVERY",
    shippingMethodId: payload?.shippingMethodId || "",
    pickupBranchId: payload?.pickupBranchId || "",
  });

  if (!shippingQuote.ok) {
    return {
      ok: false,
      status: shippingQuote.status || 422,
      error: shippingQuote.error,
    };
  }

  const deliveryFee = Number(shippingQuote.shippingFee || 0);
  const grandTotal = Number((orderTotalBeforeShipping + deliveryFee).toFixed(2));
  if (orderTotalBeforeShipping < Number(shop.deliveryConfig.minOrderAmount || 0)) return { ok: false, status: 422, error: `Minimum order amount is ${shop.deliveryConfig.minOrderAmount}.` };

  // Idempotency check (only when caller supplied an idempotency key)
  if (callerIdempotencyKey) {
    const existingRes = await executeAdminGraphql(
      `query ExistingOnlineOrderByKey($businessId: UUID!, $idempotencyKey: String!) {
        saleOrders(
          where: {
            businessId: { eq: $businessId }
            idempotencyKey: { eq: $idempotencyKey }
          }
          limit: 1
        ) {
          id
          invoiceNumber
          totalAmount
          paymentStatus
          fulfillmentStatus
        }
      }`,
      { businessId: shop.businessId, idempotencyKey }
    );
    const existing = existingRes?.saleOrders?.[0];
    if (existing) {
      return {
        ok: true,
        status: 200,
        data: {
          orderId: existing.id,
          orderNumber: existing.invoiceNumber,
          grandTotal: Number(existing.totalAmount || 0),
          paymentStatus: existing.paymentStatus,
          fulfillmentStatus: existing.fulfillmentStatus,
          idempotentReplay: true,
        },
      };
    }
  }

  // Match or create CRM Customer
  let customerId = authenticatedCustomer?.id || null;
  if (!customerId) {
    const varDefs = ["$businessId: UUID!"];
    const orClauses = [];
    const variables = { businessId: shop.businessId };

    if (customerPhone) {
      varDefs.push("$phone: String!");
      orClauses.push("{phone: {eq: $phone}}");
      variables.phone = customerPhone;
    }
    if (customerEmail) {
      varDefs.push("$email: String!");
      orClauses.push("{email: {eq: $email}}");
      variables.email = customerEmail;
    }

    if (orClauses.length > 0) {
      const custLookup = await executeAdminGraphql(
        `query FindCustomerByPhone(${varDefs.join(", ")}) {
          customers(where: { _and: [{ businessId: { eq: $businessId } }, { _or: [${orClauses.join(", ")}] }] }, limit: 2) {
            id
            fullName
          }
        }`,
        variables
      );

      if ((custLookup?.customers || []).length > 1) {
        return { ok: false, status: 409, error: "Contact details match different customer profiles. Contact the store to resolve them." };
      }
      customerId = custLookup?.customers?.[0]?.id || null;
    }
  }
  if (!customerId) {
    if (!shop.operations.registrationEnabled) return { ok: false, status: 403, error: "New customer registration is disabled. Contact the store." };
    const newCustomerId = crypto.randomUUID();
    await executeAdminGraphql(
      `mutation CreateOnlineCustomer(
        $id: UUID!
        $businessId: UUID!
        $branchId: UUID
        $fullName: String!
        $phone: String!
        $email: String
        $addressLine1: String
        $city: String
        $state: String
        $postalCode: String
      ) {
        customer_insert(data: {
          id: $id
          businessId: $businessId
          branchId: $branchId
          fullName: $fullName
          phone: $phone
          email: $email
          addressLine1: $addressLine1
          city: $city
          state: $state
          postalCode: $postalCode
        })
      }`,
      {
        id: newCustomerId,
        businessId: shop.businessId,
        branchId,
        fullName: customerName.slice(0, 120),
        phone: customerPhone.slice(0, 30),
        email: customerEmail ? customerEmail.slice(0, 255) : null,
        addressLine1: isGift ? null : String(deliveryAddress.line1 || "").trim().slice(0, 255) || null,
        city: isGift ? null : String(deliveryAddress.city || "").trim().slice(0, 100) || null,
        state: isGift ? null : String(deliveryAddress.state || "").trim().slice(0, 100) || null,
        postalCode: isGift ? null : String(deliveryAddress.pincode || "").trim().slice(0, 20) || null,
      }
    );
    customerId = newCustomerId;
  }

  const orderNumber = generateOrderNumber();
  const invoiceNumber = orderNumber;
  const isMockPaid = paymentMethod === "MOCK_SANDBOX";

  return commitOnlineCheckout({ shop, branchId, customerId, customerName, customerPhone, customerEmail, deliveryAddress, normalizedItems, subtotal, taxTotal, grandTotal, idempotencyKey, invoiceNumber, isMockPaid });
}

export async function quotePublicShipping(businessSlug, payload = {}) {
  const shopRes = await getPublicShopBySlug(businessSlug, payload.branch || null);
  if (!shopRes.ok) return shopRes;

  const { shop } = shopRes.data;
  const quote = resolveShippingQuote({
    shippingConfig: shop.shipping?._config,
    branches: shop.shipping?._branches || [],
    pincode: payload?.pincode || "",
    state: payload?.state || "",
    orderSubtotal: Number(payload?.orderSubtotal || 0),
    fulfillmentType: payload?.fulfillmentType || "DELIVERY",
    shippingMethodId: payload?.shippingMethodId || "",
    pickupBranchId: payload?.pickupBranchId || "",
  });

  if (!quote.ok) {
    return {
      ok: false,
      status: quote.status || 422,
      error: quote.error,
    };
  }

  return {
    ok: true,
    status: 200,
    data: {
      quote,
      availableMethods: shop.shipping?.methods || [],
      pickup: shop.shipping?.pickup || { isEnabled: false, branches: [] },
    },
  };
}

export async function validatePublicCoupon(businessSlug, payload = {}) {
  const shopRes = await getPublicShopBySlug(businessSlug);
  if (!shopRes.ok) return shopRes;

  const { shop, products } = shopRes.data;
  const code = String(payload?.code || "")
    .trim()
    .toUpperCase();
  if (!code) {
    return { ok: false, status: 422, error: "Coupon code is required." };
  }

  const shopCfgRes = await executeAdminGraphql(
    `query GetShopCouponsForPublic($id: UUID!) {
      onlineShop(id: $id) {
        id
        deliveryConfigJson
      }
    }`,
    { id: shop.id }
  );
  const parsed = parseJsonSafe(shopCfgRes?.onlineShop?.deliveryConfigJson, {});
  const coupons = normalizeStoreCoupons(parsed?.storeCoupons);
  const redemptions = normalizeCouponRedemptions(parsed?.storeCouponRedemptions);
  const coupon = coupons.find((c) => c.code === code) || null;

  const productMap = new Map(products.map((p) => [p.id, p]));
  const rawItems = Array.isArray(payload?.items) ? payload.items : [];
  let orderSubtotal = 0;
  const evalItems = rawItems
    .map((item) => {
      const p = productMap.get(item.productId);
      const qty = Math.max(0, Math.floor(Number(item.quantity || 0)));
      if (!p || qty <= 0) return null;
      const lineTotal = Number((Number(p.sellingPrice || 0) * qty).toFixed(2));
      orderSubtotal += lineTotal;
      return { product: p, quantity: qty, lineTotal };
    })
    .filter(Boolean);

  if (evalItems.length === 0 && Number(payload?.orderSubtotal || 0) > 0) {
    orderSubtotal = Number(payload.orderSubtotal);
  }

  const result = evaluateStorefrontCoupon({
    coupon,
    items: evalItems,
    orderSubtotal,
    customerKey: payload?.customerPhone || payload?.customerEmail || "",
    redemptions,
  });

  if (!result.ok) {
    return { ok: false, status: result.status || 422, error: result.error };
  }

  return {
    ok: true,
    status: 200,
    data: result,
  };
}

export async function quotePublicCartAndTax(businessSlug, payload = {}) {
  const shopRes = await getPublicShopBySlug(
    businessSlug,
    payload?.branch || payload?.branchSlug || ""
  );
  if (!shopRes.ok) return shopRes;

  const { shop, products } = shopRes.data;
  const rawItems = Array.isArray(payload?.items) ? payload.items : [];
  if (!rawItems.length) {
    return {
      ok: true,
      status: 200,
      data: {
        subtotal: 0,
        discountTotal: 0,
        taxTotal: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        cessAmount: 0,
        shippingFee: 0,
        grandTotal: 0,
        supplyType: "INTRA_STATE",
        gstRegistered: false,
      },
    };
  }

  const productMap = new Map(
    products.map((p) => [
      p.id,
      {
        ...p,
        taxRate: Number(p.gstRate || 0),
        taxInclusive: Boolean(p.taxInclusive),
      },
    ])
  );
  const billingItems = [];
  for (const item of rawItems) {
    const p = productMap.get(item?.productId);
    const qty = Math.floor(Number(item?.quantity || 0));
    if (!p) {
      return { ok: false, status: 422, error: "One or more products in cart are unavailable." };
    }
    if (qty <= 0) {
      return { ok: false, status: 422, error: `Invalid quantity for ${p.name}.` };
    }
    if (p.maxOrderQuantity && qty > p.maxOrderQuantity) {
      return {
        ok: false,
        status: 422,
        error: `Maximum order quantity for ${p.name} is ${p.maxOrderQuantity}.`,
      };
    }
    if (p.availabilityMode !== "ALLOW_BACKORDER" && p.availableStock < qty) {
      return {
        ok: false,
        status: 422,
        error: `Insufficient stock for ${p.name}. Available: ${p.availableStock}`,
      };
    }
    billingItems.push({ productId: p.id, quantity: qty });
  }

  const gstRegistrations = await listGstRegistrationsForBusiness(shop.businessId).catch(() => []);
  const activeBranchObj =
    (shop.shipping?._branches || []).find((b) => b.id === shop.fulfillmentBranchId) || null;
  const billing = calculateServerBilling({
    items: billingItems,
    productMap,
    business: {
      id: shop.businessId,
      name: shop.shopName,
      state: shop.contact?.state || "",
    },
    branch: activeBranchObj,
    gstRegistrations,
    transactionType:
      payload?.fulfillmentType === "PICKUP" ? "POS_COUNTER" : "DELIVERY",
    deliveryState: payload?.deliveryState || shop.contact?.state || "",
    canOverrideDiscounts: false,
  });

  if (!billing.valid) {
    return { ok: false, status: 422, error: billing.message || "Unable to calculate billing." };
  }

  const subtotal = Number(billing.taxableValue ?? 0);
  const taxTotal = Number(billing.taxAmount ?? 0);
  const discountTotal = Number(billing.totalDiscount ?? 0);
  const orderTotalBeforeShipping = Number(billing.totalAmount ?? 0);

  let shippingFee = 0;
  if (payload?.pincode || payload?.fulfillmentType === "PICKUP") {
    const sq = resolveShippingQuote({
      shippingConfig: shop.shipping?._config,
      branches: shop.shipping?._branches || [],
      pincode: payload?.pincode || "",
      state: payload?.deliveryState || "",
      orderSubtotal: orderTotalBeforeShipping,
      fulfillmentType: payload?.fulfillmentType || "DELIVERY",
      shippingMethodId: payload?.shippingMethodId || "",
      pickupBranchId: payload?.pickupBranchId || "",
    });
    if (sq.ok) {
      shippingFee = Number(sq.shippingFee || 0);
    }
  }

  const grandTotal = Number((orderTotalBeforeShipping + shippingFee).toFixed(2));
  return {
    ok: true,
    status: 200,
    data: {
      subtotal,
      discountTotal,
      taxTotal,
      cgstAmount: Number(billing.cgstAmount ?? 0),
      sgstAmount: Number(billing.sgstAmount ?? 0),
      igstAmount: Number(billing.igstAmount ?? 0),
      cessAmount: Number(billing.gstSummary?.cessAmount ?? 0),
      shippingFee,
      grandTotal,
      supplyType: billing.supplyType || "INTRA_STATE",
      gstRegistered: Boolean(billing.supplierGstin),
    },
  };
}
