/**
 * Immutable GST Invoice Snapshot & Statutory Financial-Year Numbering
 */

/**
 * Compute Indian Financial Year code (e.g. "26-27" for Apr 2026 - Mar 2027).
 */
export function getIndianFinancialYearCode(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = d.getMonth(); // 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}${String(endYear).slice(-2)}`;
}

/**
 * Format statutory sequential document number: e.g. INV/2627/0001, CN/2627/0001, DN/2627/0001
 */
export function formatStatutoryDocumentNumber(prefix, seqNumber, date = new Date()) {
  const fy = getIndianFinancialYearCode(date);
  const seq = String(Math.max(1, Number(seqNumber || 1))).padStart(4, "0");
  return `${prefix}/${fy}/${seq}`;
}

/**
 * Build an immutable GST invoice snapshot to persist at sale/invoice finalization.
 */
export function buildInvoiceSnapshot({
  capturedAt = new Date().toISOString(),
  billingResult,
  input = {},
  branch = null,
}) {
  return {
    capturedAt,
    supplierGstin: billingResult.supplierGstin,
    supplierLegalName: billingResult.gstSummary?.supplierLegalName || null,
    supplierAddress: billingResult.gstSummary?.supplierAddress || null,
    supplierState: billingResult.supplierState,
    supplierRegistrationType: billingResult.supplierRegistrationType,
    branchCode: branch?.code || null,
    branchName: branch?.name || null,
    placeOfSupplyState: billingResult.placeOfSupplyState,
    supplyType: billingResult.supplyType,
    transactionType: input.transactionType || "POS_COUNTER",
    ruleApplied: billingResult.ruleApplied,
    isReverseCharge: Boolean(billingResult.gstSummary?.isReverseCharge),
    billToName: input.billToName || null,
    billToState: input.billToState || null,
    deliveryState: input.deliveryState || null,
    deliveryAddress: input.deliveryAddress || null,
    exportDocType: billingResult.exportDocType || null,
    exportDocNumber: billingResult.exportDocNumber || null,
    taxableAmount: billingResult.taxableValue,
    cgstAmount: billingResult.cgstAmount,
    sgstAmount: billingResult.sgstAmount,
    igstAmount: billingResult.igstAmount,
    cessAmount: billingResult.gstSummary?.cessAmount || 0,
    exemptAmount: billingResult.exemptAmount,
    zeroRatedAmount: billingResult.zeroRatedAmount,
    nonGstAmount: billingResult.nonGstAmount,
    appliedOffers: billingResult.appliedOffers,
    hsnSummary: billingResult.hsnSummary,
  };
}

export function parseInvoiceSnapshot(rawJson) {
  if (!rawJson) return null;
  try {
    return JSON.parse(rawJson);
  } catch {
    return null;
  }
}
