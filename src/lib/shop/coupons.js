const UUID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i;
const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,32}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const COUPON_DISCOUNT_TYPES = [
  { id: "PERCENTAGE", label: "Percentage (%)" },
  { id: "FIXED_AMOUNT", label: "Fixed Amount (₹)" },
];

function isValidUuid(value) {
  return UUID_REGEX.test(String(value || "").trim());
}

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, " ").replace(/\n+/g, " ").trim().slice(0, maxLen);
}

export function normalizeStoreCoupons(rawCoupons) {
  if (!Array.isArray(rawCoupons)) return [];
  return rawCoupons
    .filter((c) => c && typeof c === "object" && c.id && c.code)
    .map((c) => ({
      id: String(c.id),
      code: String(c.code).trim().toUpperCase(),
      title: cleanText(c.title || c.code, 100),
      description: cleanText(c.description || "", 240),
      discountType: c.discountType === "FIXED_AMOUNT" ? "FIXED_AMOUNT" : "PERCENTAGE",
      discountValue: Math.max(0, Number(c.discountValue || 0)),
      minOrderAmount: Math.max(0, Number(c.minOrderAmount || 0)),
      maxDiscountAmount:
        c.maxDiscountAmount !== null &&
        c.maxDiscountAmount !== undefined &&
        c.maxDiscountAmount !== ""
          ? Math.max(0, Number(c.maxDiscountAmount))
          : null,
      validFrom: ISO_DATE_REGEX.test(String(c.validFrom || "")) ? String(c.validFrom) : "",
      validUntil: ISO_DATE_REGEX.test(String(c.validUntil || "")) ? String(c.validUntil) : "",
      usageLimit:
        c.usageLimit !== null && c.usageLimit !== undefined && c.usageLimit !== ""
          ? Math.max(1, Math.floor(Number(c.usageLimit)))
          : null,
      perCustomerLimit:
        c.perCustomerLimit !== null &&
        c.perCustomerLimit !== undefined &&
        c.perCustomerLimit !== ""
          ? Math.max(1, Math.floor(Number(c.perCustomerLimit)))
          : null,
      applicableProductIds: Array.isArray(c.applicableProductIds)
        ? c.applicableProductIds.filter(isValidUuid)
        : [],
      applicableCategoryIds: Array.isArray(c.applicableCategoryIds)
        ? c.applicableCategoryIds.filter(isValidUuid)
        : [],
      isActive: c.isActive !== false,
      usedCount: Math.max(0, Math.floor(Number(c.usedCount || 0))),
      createdAt: c.createdAt || null,
      updatedAt: c.updatedAt || null,
    }));
}

export function normalizeCouponRedemptions(rawRedemptions) {
  if (!Array.isArray(rawRedemptions)) return [];
  return rawRedemptions
    .filter((r) => r && typeof r === "object" && r.couponId && r.saleOrderId)
    .map((r) => ({
      id: String(r.id || `${r.couponId}-${r.saleOrderId}`),
      couponId: String(r.couponId),
      couponCode: String(r.couponCode || "").toUpperCase(),
      saleOrderId: String(r.saleOrderId),
      orderNumber: String(r.orderNumber || ""),
      customerKey: String(r.customerKey || "").toLowerCase(),
      customerName: cleanText(r.customerName || "Customer", 120),
      discountAmount: Math.max(0, Number(r.discountAmount || 0)),
      redeemedAt: r.redeemedAt || null,
    }));
}

export function validateCouponPayload(input, existingCoupons = [], editingCouponId = null) {
  const fieldErrors = {};
  const code = String(input?.code || "")
    .trim()
    .toUpperCase();
  const title = cleanText(input?.title || code, 100);
  const description = cleanText(input?.description || "", 240);
  const discountType = String(input?.discountType || "PERCENTAGE")
    .trim()
    .toUpperCase();
  const discountValue = Number(input?.discountValue ?? 0);
  const minOrderAmount = Number(input?.minOrderAmount ?? 0);
  const maxDiscountAmount =
    input?.maxDiscountAmount !== null &&
    input?.maxDiscountAmount !== undefined &&
    input?.maxDiscountAmount !== ""
      ? Number(input.maxDiscountAmount)
      : null;
  const validFrom = cleanText(input?.validFrom || "", 10);
  const validUntil = cleanText(input?.validUntil || "", 10);
  const usageLimit =
    input?.usageLimit !== null && input?.usageLimit !== undefined && input?.usageLimit !== ""
      ? Number(input.usageLimit)
      : null;
  const perCustomerLimit =
    input?.perCustomerLimit !== null &&
    input?.perCustomerLimit !== undefined &&
    input?.perCustomerLimit !== ""
      ? Number(input.perCustomerLimit)
      : null;

  if (!COUPON_CODE_REGEX.test(code)) {
    fieldErrors.code = "Coupon code must be 3-32 uppercase letters, numbers, hyphens, or underscores.";
  } else {
    const dup = existingCoupons.find(
      (c) => c.code === code && c.id !== editingCouponId
    );
    if (dup) {
      fieldErrors.code = `Coupon code "${code}" already exists in this store.`;
    }
  }

  if (discountType !== "PERCENTAGE" && discountType !== "FIXED_AMOUNT") {
    fieldErrors.discountType = "Discount type must be PERCENTAGE or FIXED_AMOUNT.";
  }
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    fieldErrors.discountValue = "Discount value must be greater than 0.";
  } else if (discountType === "PERCENTAGE" && discountValue > 100) {
    fieldErrors.discountValue = "Percentage discount cannot exceed 100%.";
  }

  if (!Number.isFinite(minOrderAmount) || minOrderAmount < 0) {
    fieldErrors.minOrderAmount = "Minimum order value must be 0 or greater.";
  }
  if (maxDiscountAmount !== null && (!Number.isFinite(maxDiscountAmount) || maxDiscountAmount <= 0)) {
    fieldErrors.maxDiscountAmount = "Maximum discount must be greater than 0.";
  }
  if (validFrom && !ISO_DATE_REGEX.test(validFrom)) {
    fieldErrors.validFrom = "Valid from date must be in YYYY-MM-DD format.";
  }
  if (validUntil && !ISO_DATE_REGEX.test(validUntil)) {
    fieldErrors.validUntil = "Valid until date must be in YYYY-MM-DD format.";
  }
  if (validFrom && validUntil && validUntil < validFrom) {
    fieldErrors.validUntil = "Expiry date must be on or after the start date.";
  }
  if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) {
    fieldErrors.usageLimit = "Usage limit must be a whole number of 1 or greater.";
  }
  if (perCustomerLimit !== null && (!Number.isInteger(perCustomerLimit) || perCustomerLimit < 1)) {
    fieldErrors.perCustomerLimit = "Per-customer limit must be a whole number of 1 or greater.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      status: fieldErrors.code?.includes("already exists") ? 409 : 422,
      code: fieldErrors.code?.includes("already exists") ? "COUPON_EXISTS" : "VALIDATION_ERROR",
      message: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      code,
      title: title || code,
      description,
      discountType,
      discountValue: Math.round(discountValue * 100) / 100,
      minOrderAmount: Math.round(minOrderAmount * 100) / 100,
      maxDiscountAmount:
        maxDiscountAmount !== null ? Math.round(maxDiscountAmount * 100) / 100 : null,
      validFrom,
      validUntil,
      usageLimit,
      perCustomerLimit,
      applicableProductIds: Array.isArray(input?.applicableProductIds)
        ? input.applicableProductIds.map((id) => String(id).trim()).filter(isValidUuid)
        : [],
      applicableCategoryIds: Array.isArray(input?.applicableCategoryIds)
        ? input.applicableCategoryIds.map((id) => String(id).trim()).filter(isValidUuid)
        : [],
      isActive: input?.isActive !== false,
    },
  };
}

export function evaluateStorefrontCoupon({
  coupon,
  items = [],
  orderSubtotal = 0,
  customerKey = "",
  redemptions = [],
  todayIsoDate = new Date().toISOString().slice(0, 10),
}) {
  if (!coupon) {
    return { ok: false, status: 404, error: "Invalid coupon code." };
  }
  if (!coupon.isActive) {
    return { ok: false, status: 422, error: `Coupon "${coupon.code}" is inactive.` };
  }
  if (coupon.validFrom && todayIsoDate < coupon.validFrom) {
    return {
      ok: false,
      status: 422,
      error: `Coupon "${coupon.code}" is not active until ${coupon.validFrom}.`,
    };
  }
  if (coupon.validUntil && todayIsoDate > coupon.validUntil) {
    return {
      ok: false,
      status: 422,
      error: `Coupon "${coupon.code}" has expired.`,
    };
  }

  const couponRedemptions = redemptions.filter((r) => r.couponId === coupon.id);
  const totalUsed = Math.max(coupon.usedCount || 0, couponRedemptions.length);
  if (coupon.usageLimit !== null && totalUsed >= coupon.usageLimit) {
    return {
      ok: false,
      status: 422,
      error: `Coupon "${coupon.code}" has reached its maximum usage limit.`,
    };
  }

  const normCustKey = String(customerKey || "").trim().toLowerCase();
  if (coupon.perCustomerLimit !== null && normCustKey) {
    const custUsed = couponRedemptions.filter((r) => r.customerKey === normCustKey).length;
    if (custUsed >= coupon.perCustomerLimit) {
      return {
        ok: false,
        status: 422,
        error: `You have already reached the usage limit for coupon "${coupon.code}".`,
      };
    }
  }

  if (coupon.minOrderAmount > 0 && orderSubtotal < coupon.minOrderAmount) {
    return {
      ok: false,
      status: 422,
      error: `Minimum order of ₹${coupon.minOrderAmount} is required for "${coupon.code}".`,
    };
  }

  const hasProdRestriction = coupon.applicableProductIds?.length > 0;
  const hasCatRestriction = coupon.applicableCategoryIds?.length > 0;
  let eligibleSubtotal = 0;

  if (!hasProdRestriction && !hasCatRestriction) {
    eligibleSubtotal = orderSubtotal;
  } else {
    const prodSet = new Set(coupon.applicableProductIds || []);
    const catSet = new Set(coupon.applicableCategoryIds || []);
    for (const item of items) {
      const pId = item.product?.id || item.productId;
      const cId = item.product?.categoryId || item.categoryId;
      if ((hasProdRestriction && prodSet.has(pId)) || (hasCatRestriction && cId && catSet.has(cId))) {
        eligibleSubtotal += Number(item.lineTotal || 0);
      }
    }
  }

  if (eligibleSubtotal <= 0) {
    return {
      ok: false,
      status: 422,
      error: `Coupon "${coupon.code}" does not apply to any items in your cart.`,
    };
  }

  let discountAmount = 0;
  if (coupon.discountType === "PERCENTAGE") {
    discountAmount = (eligibleSubtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscountAmount !== null && discountAmount > coupon.maxDiscountAmount) {
      discountAmount = coupon.maxDiscountAmount;
    }
  } else {
    discountAmount = coupon.discountValue;
  }

  discountAmount = Math.min(eligibleSubtotal, Math.max(0, Math.round(discountAmount * 100) / 100));

  return {
    ok: true,
    couponId: coupon.id,
    couponCode: coupon.code,
    discountAmount,
    eligibleSubtotal: Math.round(eligibleSubtotal * 100) / 100,
    message: `Coupon "${coupon.code}" applied (-₹${discountAmount}).`,
  };
}
