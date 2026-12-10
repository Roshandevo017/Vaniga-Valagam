import { calculateOrderDiscounts } from "@/lib/loyalty/discountEngine";
import {
  calculateOrderGst,
  determinePlaceOfSupply,
  resolveSupplierRegistration,
  round2,
} from "@/lib/tax/gstEngine";

/**
 * Shared Server-Side Billing Calculation Service
 *
 * Coordinates Discount Engine + GST Engine + Loyalty Redemption:
 * 1. Retrieve trusted product prices & quantities from server-side productMap.
 * 2. Calculate gross subtotal.
 * 3. Validate and apply eligible line, offer, and order discounts.
 * 4. Determine discounted taxable value for each tax classification.
 * 5. Calculate CGST, SGST, or IGST from supplier registration and place-of-supply rules.
 * 6. Apply validated loyalty point redemption and calculate final payable amount.
 * 7. Return complete server-verified billing breakdown.
 */
export function calculateServerBilling({
  items = [],
  productMap = new Map(),
  orderDiscount = 0,
  offers = [],
  customer = null,
  business = null,
  branch = null,
  gstRegistrations = [],
  transactionType = "POS_COUNTER",
  deliveryState = null,
  billToState = null,
  placeOfSupplyState = null,
  exportDocType = "LUT_BOND",
  exportDocNumber = null,
  redeemPoints = 0,
  loyaltyConfig = null,
  canOverrideDiscounts = true,
  asOfDate = new Date(),
}) {
  // Steps 1–3: Retrieve trusted prices, calculate subtotal, validate & apply discounts
  const discountResult = calculateOrderDiscounts({
    items,
    productMap,
    orderDiscount,
    offers,
    customer,
    asOfDate,
    canOverrideDiscounts,
  });

  if (!discountResult.valid) {
    return {
      valid: false,
      code: discountResult.code || "VALIDATION_ERROR",
      message: discountResult.message,
    };
  }

  // Step 4 & 5: Resolve supplier GST registration, place of supply, and CGST/SGST/IGST
  const supplierGst = resolveSupplierRegistration({
    business,
    branch,
    gstRegistrations,
  });
  if (supplierGst.valid === false) {
    return {
      valid: false,
      code: supplierGst.code || "VALIDATION_ERROR",
      message: supplierGst.message,
    };
  }

  const placeOfSupply = determinePlaceOfSupply({
    transactionType,
    supplierState: supplierGst.supplierState,
    deliveryState,
    billToState,
    customerState: customer?.state || null,
    explicitPlaceOfSupplyState: placeOfSupplyState,
    exportDocType,
    exportDocNumber,
  });

  const gstInputLines = discountResult.lines.map((line) => ({
    netAmount: line.taxableNet,
    product: productMap.get(line.productId) || {},
  }));

  const gstSummary = calculateOrderGst({
    lines: gstInputLines,
    supplier: supplierGst,
    placeOfSupply,
  });

  const lines = discountResult.lines.map((line, idx) => {
    const gstLine = gstSummary.lines[idx].gst;
    return {
      productId: line.productId,
      productName: line.productName,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineGross: line.lineGross,
      discountAmount: line.discountAmount,
      allocatedOfferDiscount: line.allocatedOfferDiscount,
      allocatedOrderDiscount: line.allocatedOrderDiscount,
      totalLineDiscount: line.totalLineDiscount,
      taxableValue: gstLine.taxableValue,
      hsnCode: gstLine.hsnCode,
      taxClassification: gstLine.taxClassification,
      taxRate: gstLine.taxRate,
      taxInclusive: gstLine.taxInclusive,
      cgstRate: gstLine.cgstRate,
      sgstRate: gstLine.sgstRate,
      igstRate: gstLine.igstRate,
      cgstAmount: gstLine.cgstAmount,
      sgstAmount: gstLine.sgstAmount,
      igstAmount: gstLine.igstAmount,
      taxAmount: gstLine.taxAmount,
      lineTotal: gstLine.lineTotal,
    };
  });

  const netBeforeRedeem = round2(lines.reduce((s, l) => s + l.lineTotal, 0));

  // Step 6: Validate loyalty point redemption & calculate final payable total
  let redeemDiscount = 0;
  const safeRedeemPoints = Number(redeemPoints || 0);
  if (safeRedeemPoints > 0) {
    if (!customer) {
      return {
        valid: false,
        code: "VALIDATION_ERROR",
        message: "Select a customer to redeem loyalty points.",
      };
    }
    if (!loyaltyConfig?.isEnabled) {
      return {
        valid: false,
        code: "VALIDATION_ERROR",
        message: "Loyalty program is currently disabled.",
      };
    }
    if (safeRedeemPoints < Number(loyaltyConfig.minRedeemPoints || 0)) {
      return {
        valid: false,
        code: "VALIDATION_ERROR",
        message: `Minimum ${loyaltyConfig.minRedeemPoints} points required for redemption.`,
      };
    }
    const availablePoints = Number(customer.loyaltyPoints || 0);
    if (safeRedeemPoints > availablePoints) {
      return {
        valid: false,
        code: "VALIDATION_ERROR",
        message: `Customer only has ${availablePoints} loyalty points available.`,
      };
    }
    redeemDiscount = round2(
      safeRedeemPoints * Number(loyaltyConfig.redeemValuePerPoint || 0)
    );
    const maxAllowedRedeem = round2(
      (netBeforeRedeem * Number(loyaltyConfig.maxRedeemPercent || 0)) / 100
    );
    if (redeemDiscount > maxAllowedRedeem) {
      return {
        valid: false,
        code: "VALIDATION_ERROR",
        message: `Loyalty redemption cannot exceed ${loyaltyConfig.maxRedeemPercent}% of the order (${maxAllowedRedeem.toFixed(2)}).`,
      };
    }
  }

  const totalDiscount = round2(discountResult.totalDiscount + redeemDiscount);
  const totalAmount = round2(Math.max(0, netBeforeRedeem - redeemDiscount));

  // Step 7: Return complete billing breakdown
  return {
    valid: true,
    subtotalAmount: discountResult.subtotalAmount,
    lineDiscounts: discountResult.lineDiscounts,
    offerDiscount: discountResult.offerDiscount,
    orderDiscount: discountResult.orderDiscount,
    redeemDiscount,
    totalDiscount,
    taxableValue: gstSummary.totalTaxableValue,
    taxAmount: gstSummary.totalTaxAmount,
    cgstAmount: gstSummary.cgstAmount,
    sgstAmount: gstSummary.sgstAmount,
    igstAmount: gstSummary.igstAmount,
    exemptAmount: gstSummary.exemptAmount,
    zeroRatedAmount: gstSummary.zeroRatedAmount,
    nonGstAmount: gstSummary.nonGstAmount,
    netBeforeRedeem,
    totalAmount,
    supplyType: gstSummary.supplyType,
    ruleApplied: gstSummary.ruleApplied,
    supplierState: gstSummary.supplierState,
    supplierGstin: gstSummary.supplierGstin,
    supplierRegistrationType: gstSummary.supplierRegistrationType,
    placeOfSupplyState: gstSummary.placeOfSupplyState,
    exportDocType: placeOfSupply.exportDocType || null,
    exportDocNumber: placeOfSupply.exportDocNumber || null,
    appliedOffers: discountResult.appliedOffers,
    appliedOfferCodes: discountResult.appliedOfferCodes,
    hsnSummary: gstSummary.hsnSummary,
    lines,
    gstSummary,
  };
}
