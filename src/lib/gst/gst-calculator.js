import { resolveTaxClassification } from "./gst-classification";
import { resolveEffectiveGstRate } from "./gst-rate-resolver";
import {
  extractInclusivePaise,
  fromPaise,
  percentOfPaise,
  round2,
  round4,
  splitCgstSgstPaise,
  toPaise,
} from "./gst-rounding";

/**
 * Calculate GST breakdown for a single line item using exact fixed-point paise arithmetic.
 */
export function calculateGstLine({
  netAmount,
  product = {},
  supplyType = "INTRA_STATE",
  gstEligible = true,
  isZeroRatedSupply = false,
  overrideTaxRate = null,
  overrideCessRate = null,
  rateMasterRecords = [],
  asOfDate = new Date(),
}) {
  const grossNetPaise = toPaise(netAmount);
  const safeGrossNetPaise = grossNetPaise > 0n ? grossNetPaise : 0n;

  const rateInfo = resolveEffectiveGstRate({
    product,
    rateMasterRecords,
    overrideTaxRate,
    overrideCessRate,
    asOfDate,
  });

  const mergedProduct = {
    ...product,
    taxClassification: rateInfo.taxClassification || product?.taxClassification || "TAXABLE",
  };

  const clsInfo = resolveTaxClassification({
    product: mergedProduct,
    isZeroRatedSupply,
    gstEligible,
  });

  const effectiveRate = rateInfo.gstRate;
  const effectiveCessRate = rateInfo.cessRate;
  const isTaxable =
    clsInfo.isTaxableSupply && (effectiveRate > 0 || effectiveCessRate > 0);

  if (!isTaxable) {
    const netVal = fromPaise(safeGrossNetPaise);
    return {
      hsnCode: rateInfo.hsnCode,
      taxClassification: clsInfo.taxClassification,
      taxRate: 0,
      cessRate: 0,
      taxInclusive: false,
      isReverseCharge: false,
      taxableValue: netVal,
      taxAmount: 0,
      cgstRate: 0,
      sgstRate: 0,
      igstRate: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      cessAmount: 0,
      lineTotal: netVal,
    };
  }

  const taxInclusive = Boolean(product?.taxInclusive);
  let taxablePaise;
  let gstPaise;
  let cessPaise;
  let lineTotalPaise;

  if (taxInclusive) {
    const extracted = extractInclusivePaise(
      safeGrossNetPaise,
      effectiveRate,
      effectiveCessRate
    );
    taxablePaise = extracted.taxablePaise;
    gstPaise = extracted.gstPaise;
    cessPaise = extracted.cessPaise;
    lineTotalPaise = safeGrossNetPaise;
  } else {
    taxablePaise = safeGrossNetPaise;
    gstPaise = percentOfPaise(taxablePaise, effectiveRate);
    cessPaise = percentOfPaise(taxablePaise, effectiveCessRate);
    lineTotalPaise = taxablePaise + gstPaise + cessPaise;
  }

  const totalTaxPaise = gstPaise + cessPaise;
  const isInterState = supplyType === "INTER_STATE";
  const isReverseCharge = Boolean(rateInfo.isReverseCharge);

  if (isInterState) {
    return {
      hsnCode: rateInfo.hsnCode,
      taxClassification: clsInfo.taxClassification,
      taxRate: effectiveRate,
      cessRate: effectiveCessRate,
      taxInclusive,
      isReverseCharge,
      taxableValue: fromPaise(taxablePaise),
      taxAmount: fromPaise(totalTaxPaise),
      cgstRate: 0,
      sgstRate: 0,
      igstRate: effectiveRate,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: fromPaise(gstPaise),
      cessAmount: fromPaise(cessPaise),
      lineTotal: fromPaise(isReverseCharge ? taxablePaise : lineTotalPaise),
    };
  }

  const cgstRate = round4(effectiveRate / 2);
  const sgstRate = round4(effectiveRate - cgstRate);
  const { cgstPaise, sgstPaise } = splitCgstSgstPaise(gstPaise);

  return {
    hsnCode: rateInfo.hsnCode,
    taxClassification: clsInfo.taxClassification,
    taxRate: effectiveRate,
    cessRate: effectiveCessRate,
    taxInclusive,
    isReverseCharge,
    taxableValue: fromPaise(taxablePaise),
    taxAmount: fromPaise(totalTaxPaise),
    cgstRate,
    sgstRate,
    igstRate: 0,
    cgstAmount: fromPaise(cgstPaise),
    sgstAmount: fromPaise(sgstPaise),
    igstAmount: 0,
    cessAmount: fromPaise(cessPaise),
    lineTotal: fromPaise(isReverseCharge ? taxablePaise : lineTotalPaise),
  };
}

/**
 * Calculate order-level GST totals, reverse charge flag, and HSN-wise summary.
 */
export function calculateOrderGst({
  lines = [],
  supplier = {},
  placeOfSupply = {},
  rateMasterRecords = [],
  asOfDate = new Date(),
}) {
  const computedLines = [];
  let totalTaxablePaise = 0n;
  let totalTaxPaise = 0n;
  let cgstPaise = 0n;
  let sgstPaise = 0n;
  let igstPaise = 0n;
  let cessPaise = 0n;
  let exemptPaise = 0n;
  let zeroRatedPaise = 0n;
  let nonGstPaise = 0n;
  let isReverseCharge = false;
  const hsnMap = new Map();

  for (const line of lines) {
    const gst = calculateGstLine({
      netAmount: line.netAmount,
      product: line.product,
      supplyType: placeOfSupply.supplyType || "INTRA_STATE",
      gstEligible: supplier.gstEligible !== false,
      isZeroRatedSupply: Boolean(placeOfSupply.isZeroRatedSupply),
      overrideTaxRate: line.overrideTaxRate ?? null,
      overrideCessRate: line.overrideCessRate ?? null,
      rateMasterRecords,
      asOfDate,
    });

    if (gst.isReverseCharge) isReverseCharge = true;

    const lineTaxableP = toPaise(gst.taxableValue);
    const lineTaxP = toPaise(gst.taxAmount);
    const lineCgstP = toPaise(gst.cgstAmount);
    const lineSgstP = toPaise(gst.sgstAmount);
    const lineIgstP = toPaise(gst.igstAmount);
    const lineCessP = toPaise(gst.cessAmount);

    totalTaxablePaise += lineTaxableP;
    totalTaxPaise += lineTaxP;
    cgstPaise += lineCgstP;
    sgstPaise += lineSgstP;
    igstPaise += lineIgstP;
    cessPaise += lineCessP;

    if (gst.taxClassification === "EXEMPT") {
      exemptPaise += lineTaxableP;
    } else if (gst.taxClassification === "ZERO_RATED") {
      zeroRatedPaise += lineTaxableP;
    } else if (gst.taxClassification === "NON_GST") {
      nonGstPaise += lineTaxableP;
    }

    const hsnKey = `${gst.hsnCode || "UNSPECIFIED"}|${gst.taxClassification}|${gst.taxRate}|${gst.cessRate}`;
    const existingHsn = hsnMap.get(hsnKey) || {
      hsnCode: gst.hsnCode || "UNSPECIFIED",
      taxClassification: gst.taxClassification,
      taxRate: gst.taxRate,
      cessRate: gst.cessRate,
      taxableValue: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      cessAmount: 0,
      totalTaxAmount: 0,
    };
    existingHsn.taxableValue = round2(existingHsn.taxableValue + gst.taxableValue);
    existingHsn.cgstAmount = round2(existingHsn.cgstAmount + gst.cgstAmount);
    existingHsn.sgstAmount = round2(existingHsn.sgstAmount + gst.sgstAmount);
    existingHsn.igstAmount = round2(existingHsn.igstAmount + gst.igstAmount);
    existingHsn.cessAmount = round2(existingHsn.cessAmount + gst.cessAmount);
    existingHsn.totalTaxAmount = round2(existingHsn.totalTaxAmount + gst.taxAmount);
    hsnMap.set(hsnKey, existingHsn);

    computedLines.push({
      ...line,
      gst,
    });
  }

  return {
    supplyType: placeOfSupply.supplyType || "INTRA_STATE",
    ruleApplied: placeOfSupply.ruleApplied || null,
    isDistinctPerson: Boolean(placeOfSupply.isDistinctPerson),
    isReverseCharge,
    supplierState: supplier.supplierState || null,
    supplierGstin: supplier.gstin || null,
    supplierLegalName: supplier.legalName || null,
    supplierAddress: supplier.addressLine1 || null,
    supplierRegistrationType: supplier.registrationType || "REGULAR",
    placeOfSupplyState: placeOfSupply.placeOfSupplyState || null,
    totalTaxableValue: fromPaise(totalTaxablePaise),
    totalTaxAmount: fromPaise(totalTaxPaise),
    cgstAmount: fromPaise(cgstPaise),
    sgstAmount: fromPaise(sgstPaise),
    igstAmount: fromPaise(igstPaise),
    cessAmount: fromPaise(cessPaise),
    exemptAmount: fromPaise(exemptPaise),
    zeroRatedAmount: fromPaise(zeroRatedPaise),
    nonGstAmount: fromPaise(nonGstPaise),
    hsnSummary: [...hsnMap.values()],
    lines: computedLines,
  };
}
