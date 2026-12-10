import { round2 } from "./gst-rounding";

/**
 * Resolve the effective GST rate (total GST %, CGST %, SGST %, IGST %, Cess %, Reverse Charge)
 * for a product using effective-dated GstRateMaster records (when available) or the product's
 * configured taxRate. Never hardcodes a single GST rate across products.
 */
export function resolveEffectiveGstRate({
  product = {},
  rateMasterRecords = [],
  overrideTaxRate = null,
  overrideCessRate = null,
  asOfDate = new Date(),
} = {}) {
  const hsnCode = product?.hsnCode ? String(product.hsnCode).trim() : null;
  const asOfMs = asOfDate instanceof Date ? asOfDate.getTime() : new Date(asOfDate).getTime();

  if (overrideTaxRate !== null && overrideTaxRate !== undefined) {
    const rate = Number(overrideTaxRate);
    const cess = Number(overrideCessRate ?? product?.cessRate ?? 0);
    const safeRate = Number.isFinite(rate) && rate > 0 ? round2(rate) : 0;
    const safeCess = Number.isFinite(cess) && cess > 0 ? round2(cess) : 0;
    return {
      hsnCode,
      gstRate: safeRate,
      cessRate: safeCess,
      isReverseCharge: Boolean(product?.isReverseCharge),
      source: "EXPLICIT_OVERRIDE",
    };
  }

  // Check effective-dated GstRateMaster table by HSN/SAC code
  if (hsnCode && Array.isArray(rateMasterRecords) && rateMasterRecords.length > 0) {
    const matching = rateMasterRecords
      .filter((r) => {
        if (!r || r.isActive === false) return false;
        if (String(r.hsnSacCode || "").trim() !== hsnCode) return false;
        const fromMs = r.effectiveFrom ? new Date(r.effectiveFrom).getTime() : 0;
        const toMs = r.effectiveTo ? new Date(r.effectiveTo).getTime() : Infinity;
        return asOfMs >= fromMs && asOfMs <= toMs;
      })
      .sort((a, b) => new Date(b.effectiveFrom).getTime() - new Date(a.effectiveFrom).getTime());

    if (matching.length > 0) {
      const m = matching[0];
      const igst = Number(m.igstRate || 0);
      const combined = igst > 0 ? igst : Number(m.cgstRate || 0) + Number(m.sgstRate || 0);
      return {
        hsnCode,
        gstRate: round2(Math.max(0, combined)),
        cessRate: round2(Math.max(0, Number(m.cessRate || 0))),
        isReverseCharge: Boolean(m.isReverseCharge),
        taxClassification: m.taxClassification || product?.taxClassification || "TAXABLE",
        source: "GST_RATE_MASTER",
      };
    }
  }

  const rawProdRate =
    product?.taxRate !== null && product?.taxRate !== undefined
      ? Number(product.taxRate)
      : 0;
  const rawCess =
    overrideCessRate !== null && overrideCessRate !== undefined
      ? Number(overrideCessRate)
      : Number(product?.cessRate || 0);

  return {
    hsnCode,
    gstRate: Number.isFinite(rawProdRate) && rawProdRate > 0 ? round2(rawProdRate) : 0,
    cessRate: Number.isFinite(rawCess) && rawCess > 0 ? round2(rawCess) : 0,
    isReverseCharge: Boolean(product?.isReverseCharge),
    source: "PRODUCT_MASTER",
  };
}
