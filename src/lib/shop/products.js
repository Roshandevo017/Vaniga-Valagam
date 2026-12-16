const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ONLINE_VISIBILITY_OPTIONS = [
  { id: "VISIBLE", label: "Visible on Storefront" },
  { id: "HIDDEN", label: "Hidden from Storefront" },
];

export const AVAILABILITY_MODES = [
  { id: "TRACK_INVENTORY", label: "Track Branch Inventory" },
  { id: "ALLOW_BACKORDER", label: "Allow Backorder (Always Orderable)" },
  { id: "MARK_UNAVAILABLE", label: "Temporarily Unavailable" },
];

const VISIBILITY_IDS = new Set(ONLINE_VISIBILITY_OPTIONS.map((o) => o.id));
const AVAILABILITY_IDS = new Set(AVAILABILITY_MODES.map((o) => o.id));

function isValidUuid(value) {
  return UUID_REGEX.test(String(value || "").trim());
}

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

function cleanSingleLine(value, maxLen) {
  return cleanText(value, maxLen).replace(/\n+/g, " ").trim();
}

export function isValidSafeProductImageUrl(value) {
  if (!value) return true;
  const trimmed = String(value).trim();
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function parseVariantsSafe(variantsJson) {
  if (!variantsJson) return [];
  if (Array.isArray(variantsJson)) return variantsJson;
  try {
    const parsed = JSON.parse(variantsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function normalizeStoreProductMetaMap(rawMap) {
  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) return {};
  const result = {};
  for (const [productId, entry] of Object.entries(rawMap)) {
    if (!isValidUuid(productId) || !entry || typeof entry !== "object") continue;
    const visibility = String(entry.onlineVisibility || "VISIBLE")
      .trim()
      .toUpperCase();
    const availMode = String(entry.availabilityMode || "TRACK_INVENTORY")
      .trim()
      .toUpperCase();
    const parsedOnlinePrice =
      entry.onlineSellingPrice !== null &&
      entry.onlineSellingPrice !== undefined &&
      entry.onlineSellingPrice !== ""
        ? Number(entry.onlineSellingPrice)
        : null;
    const parsedMaxQty =
      entry.maxOrderQuantity !== null &&
      entry.maxOrderQuantity !== undefined &&
      entry.maxOrderQuantity !== ""
        ? Number(entry.maxOrderQuantity)
        : null;

    result[productId] = {
      onlineDescription: cleanText(entry.onlineDescription || "", 2000),
      galleryImages: Array.isArray(entry.galleryImages)
        ? entry.galleryImages
            .map((u) => cleanSingleLine(u, 500))
            .filter((u) => u && isValidSafeProductImageUrl(u))
            .slice(0, 8)
        : [],
      onlineSellingPrice:
        parsedOnlinePrice !== null && Number.isFinite(parsedOnlinePrice) && parsedOnlinePrice >= 0
          ? Math.round(parsedOnlinePrice * 100) / 100
          : null,
      onlineVisibility: VISIBILITY_IDS.has(visibility) ? visibility : "VISIBLE",
      isFeatured: Boolean(entry.isFeatured),
      isBestseller: Boolean(entry.isBestseller),
      seoTitle: cleanSingleLine(entry.seoTitle || "", 120),
      seoDescription: cleanSingleLine(entry.seoDescription || "", 160),
      seoKeywords: cleanSingleLine(entry.seoKeywords || "", 200),
      availabilityMode: AVAILABILITY_IDS.has(availMode) ? availMode : "TRACK_INVENTORY",
      maxOrderQuantity:
        parsedMaxQty !== null && Number.isInteger(parsedMaxQty) && parsedMaxQty >= 1
          ? parsedMaxQty
          : null,
      attributes:
        entry.attributes && typeof entry.attributes === "object" && !Array.isArray(entry.attributes)
          ? Object.fromEntries(
              Object.entries(entry.attributes)
                .map(([k, v]) => [cleanSingleLine(k, 40), cleanSingleLine(v, 100)])
                .filter(([k, v]) => k && v)
            )
          : {},
    };
  }
  return result;
}

export function validateStorefrontProductPayload(input, validCategoryIds = null) {
  const fieldErrors = {};
  const isPublished = Boolean(input?.isPublished);
  const categoryId = input?.categoryId ? String(input.categoryId).trim() : null;
  const imageUrl = cleanSingleLine(input?.imageUrl || "", 500) || null;
  const onlineDescription = cleanText(input?.onlineDescription || "", 2000);
  const onlineVisibility = String(input?.onlineVisibility || "VISIBLE")
    .trim()
    .toUpperCase();
  const availabilityMode = String(input?.availabilityMode || "TRACK_INVENTORY")
    .trim()
    .toUpperCase();
  const isFeatured = Boolean(input?.isFeatured);
  const isBestseller = Boolean(input?.isBestseller);
  const seoTitle = cleanSingleLine(input?.seoTitle || "", 120);
  const seoDescription = cleanSingleLine(input?.seoDescription || "", 160);
  const seoKeywords = cleanSingleLine(input?.seoKeywords || "", 200);

  if (categoryId) {
    if (!isValidUuid(categoryId)) {
      fieldErrors.categoryId = "Invalid category identifier.";
    } else if (validCategoryIds && !validCategoryIds.has(categoryId)) {
      fieldErrors.categoryId = "Selected category does not belong to this business.";
    }
  }

  if (imageUrl && !isValidSafeProductImageUrl(imageUrl)) {
    fieldErrors.imageUrl = "Primary image URL must start with http://, https://, or /.";
  }

  const rawGallery = Array.isArray(input?.galleryImages) ? input.galleryImages : [];
  const galleryImages = [];
  for (const rawUrl of rawGallery.slice(0, 8)) {
    const cleaned = cleanSingleLine(rawUrl, 500);
    if (!cleaned) continue;
    if (!isValidSafeProductImageUrl(cleaned)) {
      fieldErrors.galleryImages = "All gallery image URLs must start with http://, https://, or /.";
      break;
    }
    if (!galleryImages.includes(cleaned)) {
      galleryImages.push(cleaned);
    }
  }

  let onlineSellingPrice = null;
  if (
    input?.onlineSellingPrice !== null &&
    input?.onlineSellingPrice !== undefined &&
    input?.onlineSellingPrice !== ""
  ) {
    const parsedPrice = Number(input.onlineSellingPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      fieldErrors.onlineSellingPrice = "Online selling price must be 0 or greater.";
    } else {
      onlineSellingPrice = Math.round(parsedPrice * 100) / 100;
    }
  }

  let maxOrderQuantity = null;
  if (
    input?.maxOrderQuantity !== null &&
    input?.maxOrderQuantity !== undefined &&
    input?.maxOrderQuantity !== ""
  ) {
    const parsedMax = Number(input.maxOrderQuantity);
    if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 9999) {
      fieldErrors.maxOrderQuantity = "Max order quantity must be an integer between 1 and 9999.";
    } else {
      maxOrderQuantity = parsedMax;
    }
  }

  if (!VISIBILITY_IDS.has(onlineVisibility)) {
    fieldErrors.onlineVisibility = "Select a valid online visibility option.";
  }
  if (!AVAILABILITY_IDS.has(availabilityMode)) {
    fieldErrors.availabilityMode = "Select a valid product availability mode.";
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

  return {
    ok: true,
    data: {
      isPublished,
      categoryId,
      imageUrl,
      meta: {
        onlineDescription,
        galleryImages,
        onlineSellingPrice,
        onlineVisibility,
        isFeatured,
        isBestseller,
        seoTitle,
        seoDescription,
        seoKeywords,
        availabilityMode,
        maxOrderQuantity,
      },
    },
  };
}

export function mergeProductWithStorefrontMeta(product, availableStock = 0, rawMeta = null) {
  const meta = rawMeta || {
    onlineDescription: "",
    galleryImages: [],
    onlineSellingPrice: null,
    onlineVisibility: "VISIBLE",
    isFeatured: false,
    isBestseller: false,
    seoTitle: "",
    seoDescription: "",
    seoKeywords: "",
    availabilityMode: "TRACK_INVENTORY",
    maxOrderQuantity: null,
  };
  const basePrice = Number(product.sellingPrice || 0);
  const effectiveOnlinePrice =
    meta.onlineSellingPrice !== null && meta.onlineSellingPrice !== undefined
      ? meta.onlineSellingPrice
      : basePrice;
  const variants = parseVariantsSafe(product.variantsJson);

  return {
    id: product.id,
    name: product.name,
    sku: product.sku || "",
    categoryId: product.categoryId || product.category?.id || null,
    categoryName: product.category?.name || "Uncategorized",
    description: product.description || "",
    sellingPrice: basePrice,
    onlineSellingPrice: meta.onlineSellingPrice,
    effectiveOnlinePrice,
    taxRate: Number(product.taxRate || 0),
    taxInclusive: Boolean(product.taxInclusive),
    hsnCode: product.hsnCode || "",
    unit: product.unit || "PCS",
    productType: product.productType || "SIMPLE",
    variants,
    imageUrl: product.imageUrl || null,
    isActive: product.isActive !== false,
    isPublished: Boolean(product.isPublished),
    publishedAt: product.publishedAt || null,
    availableStock,
    ...meta,
  };
}
