import { round2 } from "@/lib/tax/gstEngine";

/**
 * Allocate a discount amount proportionally across a set of target lines
 * based on each line's remaining net value, with penny-safe remainder on the last line.
 */
function allocateProportionally(lines, targetIndices, totalToAllocate) {
  const allocations = new Map();
  if (totalToAllocate <= 0 || targetIndices.length === 0) return allocations;

  const eligibleSum = round2(
    targetIndices.reduce((sum, idx) => sum + Math.max(0, lines[idx].remainingNet), 0)
  );
  if (eligibleSum <= 0) return allocations;

  const cappedTotal = round2(Math.min(totalToAllocate, eligibleSum));
  let remaining = cappedTotal;

  for (let i = 0; i < targetIndices.length; i++) {
    const idx = targetIndices[i];
    const lineRemaining = Math.max(0, lines[idx].remainingNet);
    let share =
      i === targetIndices.length - 1
        ? round2(remaining)
        : round2((lineRemaining / eligibleSum) * cappedTotal);
    share = round2(Math.min(lineRemaining, Math.max(0, share)));
    remaining = round2(remaining - share);
    allocations.set(idx, share);
  }

  return allocations;
}

/**
 * Validate customer eligibility for an offer when customer restrictions exist.
 */
function checkCustomerEligibility(offer, customer) {
  if (customer && customer.isActive === false) {
    return { valid: false, message: "Selected customer account is inactive." };
  }

  const eligibleSegments = Array.isArray(offer.eligibleSegments)
    ? offer.eligibleSegments.map((s) => String(s).toUpperCase())
    : [];
  const eligibleTiers = Array.isArray(offer.eligibleTiers)
    ? offer.eligibleTiers.map((t) => String(t).toUpperCase())
    : [];
  const requiresCustomer =
    Boolean(offer.requiresCustomer) ||
    eligibleSegments.length > 0 ||
    eligibleTiers.length > 0;

  if (requiresCustomer && !customer) {
    return {
      valid: false,
      message: `Offer "${offer.code}" requires an eligible customer to be selected.`,
    };
  }

  if (customer && eligibleSegments.length > 0) {
    const seg = String(customer.segment || "REGULAR").toUpperCase();
    if (!eligibleSegments.includes(seg)) {
      return {
        valid: false,
        message: `Offer "${offer.code}" is restricted to ${eligibleSegments.join(", ")} customers.`,
      };
    }
  }

  if (customer && eligibleTiers.length > 0) {
    const tier = String(customer.loyaltyTier || "BRONZE").toUpperCase();
    if (!eligibleTiers.includes(tier)) {
      return {
        valid: false,
        message: `Offer "${offer.code}" is restricted to ${eligibleTiers.join(", ")} loyalty tiers.`,
      };
    }
  }

  return { valid: true };
}

/**
 * Evaluate a single database Offer against cart lines and allocate its discount
 * strictly to eligible lines (supporting ALL, PRODUCTS, and CATEGORIES scopes).
 */
export function evaluateSingleOffer({
  offer,
  lines = [],
  productMap = new Map(),
  customer = null,
  asOfDate = new Date(),
}) {
  if (!offer || !offer.isActive) {
    return { valid: false, message: "Offer is inactive or unavailable." };
  }

  const nowMs = asOfDate instanceof Date ? asOfDate.getTime() : new Date(asOfDate).getTime();
  const startsMs = new Date(offer.startsAt).getTime();
  const endsMs = new Date(offer.endsAt).getTime();

  if (Number.isFinite(startsMs) && nowMs < startsMs) {
    return { valid: false, message: `Offer "${offer.code}" is not active yet.` };
  }
  if (Number.isFinite(endsMs) && nowMs > endsMs) {
    return { valid: false, message: `Offer "${offer.code}" has expired.` };
  }

  if (
    offer.usageLimit !== null &&
    offer.usageLimit !== undefined &&
    Number(offer.usageCount || 0) >= Number(offer.usageLimit)
  ) {
    return {
      valid: false,
      message: `Offer "${offer.code}" has reached its maximum usage limit.`,
    };
  }

  const customerCheck = checkCustomerEligibility(offer, customer);
  if (!customerCheck.valid) {
    return customerCheck;
  }

  const eligibleIndices = [];
  let eligibleSubtotal = 0;
  let totalCartSubtotal = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNet = round2(
      Math.max(0, Number(line.remainingNet ?? line.lineTotal ?? 0))
    );
    totalCartSubtotal = round2(totalCartSubtotal + lineNet);

    let matches = false;
    if (offer.scopeType === "ALL") {
      matches = true;
    } else if (offer.scopeType === "PRODUCTS") {
      matches = (offer.eligibleProductIds || []).includes(line.productId);
    } else if (offer.scopeType === "CATEGORIES") {
      const prod = productMap.get(line.productId);
      matches = Boolean(
        prod?.categoryId && (offer.eligibleCategoryIds || []).includes(prod.categoryId)
      );
    }

    if (matches && lineNet > 0) {
      eligibleIndices.push(i);
      eligibleSubtotal = round2(eligibleSubtotal + lineNet);
    }
  }

  if (eligibleSubtotal <= 0) {
    return {
      valid: false,
      message: `Offer "${offer.code}" does not apply to any items in your cart.`,
    };
  }

  const minPurchase = Number(offer.minPurchaseAmount || 0);
  if (totalCartSubtotal < minPurchase) {
    return {
      valid: false,
      message: `Minimum purchase of ${minPurchase.toFixed(2)} required for "${offer.code}".`,
    };
  }

  const discountVal = Number(offer.discountValue || 0);
  if (!Number.isFinite(discountVal) || discountVal <= 0) {
    return { valid: false, message: `Offer "${offer.code}" has an invalid discount value.` };
  }

  let discountAmount = 0;
  if (offer.discountType === "PERCENTAGE") {
    discountAmount = round2((eligibleSubtotal * discountVal) / 100);
    if (offer.maxDiscountAmount !== null && offer.maxDiscountAmount !== undefined && Number(offer.maxDiscountAmount) > 0) {
      discountAmount = Math.min(discountAmount, Number(offer.maxDiscountAmount));
    }
    discountAmount = Math.min(discountAmount, eligibleSubtotal);
  } else {
    discountAmount = Math.min(discountVal, eligibleSubtotal);
  }

  discountAmount = round2(Math.max(0, discountAmount));

  const normalizedLines = lines.map((l) => ({
    ...l,
    remainingNet: round2(Math.max(0, Number(l.remainingNet ?? l.lineTotal ?? 0))),
  }));
  const allocations = allocateProportionally(
    normalizedLines,
    eligibleIndices,
    discountAmount
  );

  return {
    valid: true,
    offer,
    discountAmount,
    eligibleSubtotal,
    allocations,
  };
}

/**
 * Shared server-side discount calculation for POS & order quotes.
 * Computes line discounts, promo offers (allocated strictly to eligible lines),
 * and order-level discounts without allowing negative taxable values or duplicate codes.
 */
export function calculateOrderDiscounts({
  items = [],
  productMap = new Map(),
  orderDiscount = 0,
  offers = [],
  customer = null,
  asOfDate = new Date(),
  canOverrideDiscounts = true,
}) {
  const safeOrderDiscount = round2(Number(orderDiscount ?? 0));
  if (!Number.isFinite(safeOrderDiscount) || safeOrderDiscount < 0) {
    return { valid: false, message: "Order discount must be non-negative." };
  }

  const hasManualDiscounts =
    safeOrderDiscount > 0 ||
    items.some((item) => Number(item?.discountAmount || 0) > 0);
  if (!canOverrideDiscounts && hasManualDiscounts) {
    return {
      valid: false,
      code: "FORBIDDEN",
      message: "You are not authorized to apply manual discount overrides.",
    };
  }

  let subtotalAmount = 0;
  let lineDiscounts = 0;
  const workingLines = [];

  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product || !product.isActive) {
      return {
        valid: false,
        message: "One or more selected products are unavailable.",
      };
    }

    const quantity = Number(item.quantity || 0);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { valid: false, message: `Invalid quantity for ${product.name}.` };
    }

    const unitPrice = round2(Number(product.sellingPrice || 0));
    const lineGross = round2(quantity * unitPrice);
    const manualLineDiscount = round2(Number(item.discountAmount || 0));

    if (!Number.isFinite(manualLineDiscount) || manualLineDiscount < 0) {
      return {
        valid: false,
        message: `Discount for ${product.name} cannot be negative.`,
      };
    }
    if (manualLineDiscount > lineGross) {
      return {
        valid: false,
        message: `Discount exceeds line subtotal for ${product.name}.`,
      };
    }

    const netAfterLineDisc = round2(lineGross - manualLineDiscount);
    subtotalAmount = round2(subtotalAmount + lineGross);
    lineDiscounts = round2(lineDiscounts + manualLineDiscount);

    workingLines.push({
      productId: item.productId,
      productName: product.name,
      quantity,
      unitPrice,
      lineGross,
      discountAmount: manualLineDiscount,
      allocatedOfferDiscount: 0,
      allocatedOrderDiscount: 0,
      remainingNet: netAfterLineDisc,
    });
  }

  const netBeforeOffers = round2(
    workingLines.reduce((s, l) => s + l.remainingNet, 0)
  );
  if (safeOrderDiscount > netBeforeOffers) {
    return {
      valid: false,
      message: "Order discount exceeds eligible subtotal.",
    };
  }

  // Apply validated database offers sequentially, checking duplicates
  const seenOfferCodes = new Set();
  const appliedOffers = [];
  let offerDiscount = 0;

  for (const offer of offers) {
    const code = String(offer?.code || "").trim().toUpperCase();
    if (!code) continue;
    if (seenOfferCodes.has(code)) {
      return {
        valid: false,
        code: "DUPLICATE_OFFER",
        message: `Offer code "${code}" cannot be applied more than once.`,
      };
    }
    seenOfferCodes.add(code);

    const evalRes = evaluateSingleOffer({
      offer,
      lines: workingLines,
      productMap,
      customer,
      asOfDate,
    });
    if (!evalRes.valid) {
      return {
        valid: false,
        code: "INVALID_OFFER",
        message: evalRes.message,
      };
    }

    for (const [idx, share] of evalRes.allocations.entries()) {
      workingLines[idx].allocatedOfferDiscount = round2(
        workingLines[idx].allocatedOfferDiscount + share
      );
      workingLines[idx].remainingNet = round2(
        Math.max(0, workingLines[idx].remainingNet - share)
      );
    }

    offerDiscount = round2(offerDiscount + evalRes.discountAmount);
    appliedOffers.push({
      id: offer.id,
      code: offer.code,
      name: offer.name,
      discountAmount: evalRes.discountAmount,
    });
  }

  // Apply manual orderDiscount proportionally across remaining net of all lines
  const remainingSubtotalAfterOffers = round2(
    workingLines.reduce((s, l) => s + l.remainingNet, 0)
  );
  const effectiveOrderDiscount = round2(
    Math.min(safeOrderDiscount, remainingSubtotalAfterOffers)
  );

  if (effectiveOrderDiscount > 0) {
    const allIndices = workingLines
      .map((l, idx) => (l.remainingNet > 0 ? idx : -1))
      .filter((idx) => idx >= 0);
    const orderAllocations = allocateProportionally(
      workingLines,
      allIndices,
      effectiveOrderDiscount
    );
    for (const [idx, share] of orderAllocations.entries()) {
      workingLines[idx].allocatedOrderDiscount = round2(
        workingLines[idx].allocatedOrderDiscount + share
      );
      workingLines[idx].remainingNet = round2(
        Math.max(0, workingLines[idx].remainingNet - share)
      );
    }
  }

  const finalLines = workingLines.map((l) => ({
    ...l,
    totalLineDiscount: round2(
      l.discountAmount + l.allocatedOfferDiscount + l.allocatedOrderDiscount
    ),
    taxableNet: round2(Math.max(0, l.remainingNet)),
  }));

  const totalDiscount = round2(
    lineDiscounts + offerDiscount + effectiveOrderDiscount
  );
  const netTaxableSubtotal = round2(Math.max(0, subtotalAmount - totalDiscount));

  return {
    valid: true,
    subtotalAmount,
    lineDiscounts,
    offerDiscount,
    orderDiscount: effectiveOrderDiscount,
    totalDiscount,
    netTaxableSubtotal,
    appliedOffers,
    appliedOfferCodes: appliedOffers.map((o) => o.code),
    lines: finalLines,
  };
}
