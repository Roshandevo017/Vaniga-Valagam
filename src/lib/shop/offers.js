const UUID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const OFFER_SCOPES = [
  { id: "PRODUCT", label: "Product Offer" },
  { id: "CATEGORY", label: "Category Offer" },
  { id: "BUSINESS_WIDE", label: "Business-Wide Offer" },
  { id: "FESTIVAL", label: "Festival Promotion" },
];

export const OFFER_DISCOUNT_TYPES = [
  { id: "PERCENTAGE", label: "Percentage (%)" },
  { id: "FIXED_AMOUNT", label: "Fixed Amount (₹)" },
  { id: "BUY_X_GET_Y", label: "Buy X Get Y Free" },
];

const SCOPE_IDS = new Set(OFFER_SCOPES.map((s) => s.id));
const DISCOUNT_TYPE_IDS = new Set(OFFER_DISCOUNT_TYPES.map((d) => d.id));

function isValidUuid(value) {
  return UUID_REGEX.test(String(value || "").trim());
}

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, " ").replace(/\n+/g, " ").trim().slice(0, maxLen);
}

export function normalizeStoreOffers(rawOffers) {
  if (!Array.isArray(rawOffers)) return [];
  return rawOffers
    .filter((o) => o && typeof o === "object" && o.id && o.title)
    .map((o) => ({
      id: String(o.id),
      title: cleanText(o.title, 120),
      description: cleanText(o.description || "", 240),
      scope: SCOPE_IDS.has(o.scope) ? o.scope : "BUSINESS_WIDE",
      discountType: DISCOUNT_TYPE_IDS.has(o.discountType) ? o.discountType : "PERCENTAGE",
      discountValue: Math.max(0, Number(o.discountValue || 0)),
      buyQty: Math.max(1, Math.floor(Number(o.buyQty || 1))),
      getQty: Math.max(1, Math.floor(Number(o.getQty || 1))),
      minOrderAmount: Math.max(0, Number(o.minOrderAmount || 0)),
      maxDiscountAmount:
        o.maxDiscountAmount !== null &&
        o.maxDiscountAmount !== undefined &&
        o.maxDiscountAmount !== ""
          ? Math.max(0, Number(o.maxDiscountAmount))
          : null,
      priority: Math.max(1, Math.min(100, Math.floor(Number(o.priority || 10)))),
      startDate: ISO_DATE_REGEX.test(String(o.startDate || "")) ? String(o.startDate) : "",
      expiryDate: ISO_DATE_REGEX.test(String(o.expiryDate || "")) ? String(o.expiryDate) : "",
      applicableProductIds: Array.isArray(o.applicableProductIds)
        ? o.applicableProductIds.filter(isValidUuid)
        : [],
      applicableCategoryIds: Array.isArray(o.applicableCategoryIds)
        ? o.applicableCategoryIds.filter(isValidUuid)
        : [],
      stackableWithCoupons: Boolean(o.stackableWithCoupons),
      isActive: o.isActive !== false,
      redemptionCount: Math.max(0, Math.floor(Number(o.redemptionCount || 0))),
      totalDiscountGiven: Math.max(0, Number(o.totalDiscountGiven || 0)),
      createdAt: o.createdAt || null,
      updatedAt: o.updatedAt || null,
    }))
    .sort((a, b) => a.priority - b.priority);
}

export function validateShopOfferPayload(input) {
  const fieldErrors = {};
  const title = cleanText(input?.title || "", 120);
  const description = cleanText(input?.description || "", 240);
  const scope = String(input?.scope || "BUSINESS_WIDE").trim().toUpperCase();
  const discountType = String(input?.discountType || "PERCENTAGE").trim().toUpperCase();
  const discountValue = Number(input?.discountValue ?? 0);
  const buyQty = Number(input?.buyQty ?? 1);
  const getQty = Number(input?.getQty ?? 1);
  const minOrderAmount = Number(input?.minOrderAmount ?? 0);
  const maxDiscountAmount =
    input?.maxDiscountAmount !== null &&
    input?.maxDiscountAmount !== undefined &&
    input?.maxDiscountAmount !== ""
      ? Number(input.maxDiscountAmount)
      : null;
  const priority = Number(input?.priority ?? 10);
  const startDate = cleanText(input?.startDate || "", 10);
  const expiryDate = cleanText(input?.expiryDate || "", 10);

  if (title.length < 2 || title.length > 120) {
    fieldErrors.title = "Offer title must be between 2 and 120 characters.";
  }
  if (!SCOPE_IDS.has(scope)) {
    fieldErrors.scope = "Select a valid offer scope.";
  }
  if (!DISCOUNT_TYPE_IDS.has(discountType)) {
    fieldErrors.discountType = "Select a valid discount type.";
  }
  if (discountType === "BUY_X_GET_Y") {
    if (!Number.isInteger(buyQty) || buyQty < 1) {
      fieldErrors.buyQty = "Buy quantity must be at least 1.";
    }
    if (!Number.isInteger(getQty) || getQty < 1) {
      fieldErrors.getQty = "Get quantity must be at least 1.";
    }
  } else {
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      fieldErrors.discountValue = "Discount value must be greater than 0.";
    } else if (discountType === "PERCENTAGE" && discountValue > 100) {
      fieldErrors.discountValue = "Percentage discount cannot exceed 100%.";
    }
  }
  if (!Number.isFinite(minOrderAmount) || minOrderAmount < 0) {
    fieldErrors.minOrderAmount = "Minimum order amount must be 0 or greater.";
  }
  if (maxDiscountAmount !== null && (!Number.isFinite(maxDiscountAmount) || maxDiscountAmount <= 0)) {
    fieldErrors.maxDiscountAmount = "Maximum discount cap must be greater than 0.";
  }
  if (!Number.isInteger(priority) || priority < 1 || priority > 100) {
    fieldErrors.priority = "Priority must be an integer between 1 (highest) and 100.";
  }
  if (startDate && !ISO_DATE_REGEX.test(startDate)) {
    fieldErrors.startDate = "Start date must be in YYYY-MM-DD format.";
  }
  if (expiryDate && !ISO_DATE_REGEX.test(expiryDate)) {
    fieldErrors.expiryDate = "Expiry date must be in YYYY-MM-DD format.";
  }
  if (startDate && expiryDate && expiryDate < startDate) {
    fieldErrors.expiryDate = "Expiry date must be on or after the start date.";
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
      title,
      description,
      scope,
      discountType,
      discountValue: discountType === "BUY_X_GET_Y" ? 0 : Math.round(discountValue * 100) / 100,
      buyQty: discountType === "BUY_X_GET_Y" ? buyQty : 1,
      getQty: discountType === "BUY_X_GET_Y" ? getQty : 1,
      minOrderAmount: Math.round(minOrderAmount * 100) / 100,
      maxDiscountAmount:
        maxDiscountAmount !== null ? Math.round(maxDiscountAmount * 100) / 100 : null,
      priority,
      startDate,
      expiryDate,
      applicableProductIds: Array.isArray(input?.applicableProductIds)
        ? input.applicableProductIds.map((id) => String(id).trim()).filter(isValidUuid)
        : [],
      applicableCategoryIds: Array.isArray(input?.applicableCategoryIds)
        ? input.applicableCategoryIds.map((id) => String(id).trim()).filter(isValidUuid)
        : [],
      stackableWithCoupons: Boolean(input?.stackableWithCoupons),
      isActive: input?.isActive !== false,
    },
  };
}

export function evaluateStorefrontOffers({
  offers = [],
  items = [],
  orderSubtotal = 0,
  todayIsoDate = new Date().toISOString().slice(0, 10),
}) {
  const active = [...offers]
    .filter((o) => {
      if (!o.isActive) return false;
      if (o.startDate && todayIsoDate < o.startDate) return false;
      if (o.expiryDate && todayIsoDate > o.expiryDate) return false;
      if (o.minOrderAmount > 0 && orderSubtotal < o.minOrderAmount) return false;
      return true;
    })
    .sort((a, b) => a.priority - b.priority);

  let bestOffer = null;
  let bestDiscount = 0;

  for (const offer of active) {
    const prodSet = new Set(offer.applicableProductIds || []);
    const catSet = new Set(offer.applicableCategoryIds || []);
    const isProductScope = offer.scope === "PRODUCT" && prodSet.size > 0;
    const isCategoryScope = offer.scope === "CATEGORY" && catSet.size > 0;

    let eligibleSubtotal = 0;
    let bogoDiscount = 0;

    for (const item of items) {
      const pId = item.product?.id || item.productId;
      const cId = item.product?.categoryId || item.categoryId;
      const eligible =
        (!isProductScope && !isCategoryScope) ||
        (isProductScope && prodSet.has(pId)) ||
        (isCategoryScope && cId && catSet.has(cId));
      if (!eligible) continue;

      eligibleSubtotal += Number(item.lineTotal || 0);
      if (offer.discountType === "BUY_X_GET_Y") {
        const bundle = offer.buyQty + offer.getQty;
        const qty = Math.floor(Number(item.quantity || 0));
        if (bundle > 0 && qty >= bundle) {
          const freeUnits = Math.floor(qty / bundle) * offer.getQty;
          bogoDiscount += freeUnits * Number(item.unitPrice || item.product?.sellingPrice || 0);
        }
      }
    }

    if (eligibleSubtotal <= 0) continue;

    let discount = 0;
    if (offer.discountType === "BUY_X_GET_Y") {
      discount = bogoDiscount;
    } else if (offer.discountType === "PERCENTAGE") {
      discount = (eligibleSubtotal * offer.discountValue) / 100;
      if (offer.maxDiscountAmount !== null && discount > offer.maxDiscountAmount) {
        discount = offer.maxDiscountAmount;
      }
    } else {
      discount = offer.discountValue;
    }

    discount = Math.min(eligibleSubtotal, Math.max(0, Math.round(discount * 100) / 100));
    if (discount > bestDiscount) {
      bestDiscount = discount;
      bestOffer = offer;
      break; // Highest priority eligible offer wins (prevents conflicting offer stacking)
    }
  }

  return {
    appliedOffer: bestOffer,
    offerDiscountAmount: bestDiscount,
    stackableWithCoupons: bestOffer ? Boolean(bestOffer.stackableWithCoupons) : true,
  };
}

export const validateOfferPayload = validateShopOfferPayload;
