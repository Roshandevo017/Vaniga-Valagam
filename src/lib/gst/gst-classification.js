export const VALID_TAX_CLASSIFICATIONS = new Set([
  "TAXABLE",
  "EXEMPT",
  "ZERO_RATED",
  "NON_GST",
]);

export const SUPPLY_BUNDLE_TYPES = new Set(["SINGLE", "COMPOSITE", "MIXED"]);

/**
 * Normalize and resolve the applicable GST tax classification for a product or supply.
 * Zero-rated supplies (e.g. Export/SEZ under LUT) override TAXABLE to ZERO_RATED.
 */
export function resolveTaxClassification({
  product = {},
  isZeroRatedSupply = false,
  gstEligible = true,
} = {}) {
  let classification = String(product?.taxClassification || "TAXABLE")
    .trim()
    .toUpperCase();
  if (!VALID_TAX_CLASSIFICATIONS.has(classification)) {
    classification = "TAXABLE";
  }

  if (isZeroRatedSupply) {
    classification = "ZERO_RATED";
  }

  const isTaxableSupply = gstEligible && classification === "TAXABLE";

  return {
    taxClassification: classification,
    isTaxableSupply,
    isExempt: classification === "EXEMPT",
    isZeroRated: classification === "ZERO_RATED",
    isNonGst: classification === "NON_GST",
  };
}

/**
 * Section 8 CGST Act Composite & Mixed Supply rate resolution:
 * - COMPOSITE: uses the principal supply's GST rate (or first item marked isPrincipalSupply).
 * - MIXED: uses the highest GST rate among all bundled items.
 */
export function resolveBundleSupplyRate(bundleType = "SINGLE", bundleItems = []) {
  const normType = String(bundleType || "SINGLE").trim().toUpperCase();
  if (!Array.isArray(bundleItems) || bundleItems.length === 0) {
    return { bundleType: "SINGLE", effectiveRate: null, effectiveCessRate: 0 };
  }

  if (normType === "COMPOSITE") {
    const principal =
      bundleItems.find((i) => i.isPrincipalSupply) || bundleItems[0];
    return {
      bundleType: "COMPOSITE",
      effectiveRate: Number(principal?.taxRate || 0),
      effectiveCessRate: Number(principal?.cessRate || 0),
    };
  }

  if (normType === "MIXED") {
    let highest = bundleItems[0];
    for (const item of bundleItems) {
      const currTotal = Number(item?.taxRate || 0) + Number(item?.cessRate || 0);
      const bestTotal = Number(highest?.taxRate || 0) + Number(highest?.cessRate || 0);
      if (currTotal > bestTotal) highest = item;
    }
    return {
      bundleType: "MIXED",
      effectiveRate: Number(highest?.taxRate || 0),
      effectiveCessRate: Number(highest?.cessRate || 0),
    };
  }

  return { bundleType: "SINGLE", effectiveRate: null, effectiveCessRate: 0 };
}
