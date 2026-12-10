import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  formatStatutoryDocumentNumber,
  isValidGstin,
  isValidHsnSac,
  round2,
  sumMoney,
} from "./gst-engine";

// ============================================================================
// HSN / SAC MASTER & EFFECTIVE-DATED GST RATE MASTER
// ============================================================================

export async function listHsnSacAndRates(businessId) {
  const data = await executeAdminGraphql(
    `query ListHsnAndRates($businessId: UUID!) {
      hsnSacMasters(where: { businessId: { eq: $businessId } }) {
        id businessId code description itemType defaultClassification isActive createdAt updatedAt
      }
      gstRateMasters(where: { businessId: { eq: $businessId } }) {
        id businessId hsnSacCode taxClassification cgstRate sgstRate igstRate cessRate isReverseCharge effectiveFrom effectiveTo isActive createdAt updatedAt
      }
    }`,
    { businessId }
  );
  return {
    hsnSacList: (data?.hsnSacMasters || []).sort((a, b) =>
      String(a.code).localeCompare(String(b.code))
    ),
    rateList: (data?.gstRateMasters || []).sort((a, b) =>
      String(b.effectiveFrom).localeCompare(String(a.effectiveFrom))
    ),
  };
}

export async function createHsnSacMaster(businessId, body) {
  const code = String(body?.code || "").trim();
  if (!isValidHsnSac(code)) {
    return { ok: false, status: 422, message: "HSN/SAC code must be 4 to 8 digits." };
  }
  const description = String(body?.description || "").trim();
  if (description.length < 2 || description.length > 255) {
    return { ok: false, status: 422, message: "Description must be 2–255 characters." };
  }
  const itemType = ["GOODS", "SERVICES"].includes(String(body?.itemType || "GOODS").toUpperCase())
    ? String(body.itemType).toUpperCase()
    : "GOODS";
  const defaultClassification = ["TAXABLE", "EXEMPT", "ZERO_RATED", "NON_GST"].includes(
    String(body?.defaultClassification || "TAXABLE").toUpperCase()
  )
    ? String(body.defaultClassification).toUpperCase()
    : "TAXABLE";

  const res = await executeAdminGraphql(
    `mutation CreateHsnSac($businessId: UUID!, $code: String!, $description: String!, $itemType: String!, $defaultClassification: String!, $isActive: Boolean!, $updatedAt: Timestamp!) {
      hsnSacMaster_insert(data: {
        businessId: $businessId
        code: $code
        description: $description
        itemType: $itemType
        defaultClassification: $defaultClassification
        isActive: $isActive
        updatedAt: $updatedAt
      })
    }`,
    {
      businessId,
      code,
      description,
      itemType,
      defaultClassification,
      isActive: body?.isActive !== false,
      updatedAt: new Date().toISOString(),
    }
  );
  return { ok: true, id: res?.hsnSacMaster_insert?.id || null };
}

export async function createGstRateMaster(businessId, body) {
  const hsnSacCode = String(body?.hsnSacCode || "").trim();
  if (!isValidHsnSac(hsnSacCode)) {
    return { ok: false, status: 422, message: "HSN/SAC code must be 4 to 8 digits." };
  }
  const taxClassification = ["TAXABLE", "EXEMPT", "ZERO_RATED", "NON_GST"].includes(
    String(body?.taxClassification || "TAXABLE").toUpperCase()
  )
    ? String(body.taxClassification).toUpperCase()
    : "TAXABLE";

  const igstRate = round2(Number(body?.igstRate ?? 0));
  const cgstRate =
    body?.cgstRate !== undefined && body?.cgstRate !== ""
      ? round2(Number(body.cgstRate))
      : round2(igstRate / 2);
  const sgstRate =
    body?.sgstRate !== undefined && body?.sgstRate !== ""
      ? round2(Number(body.sgstRate))
      : round2(igstRate - cgstRate);
  const cessRate = round2(Number(body?.cessRate ?? 0));

  if (
    !Number.isFinite(igstRate) ||
    igstRate < 0 ||
    igstRate > 100 ||
    !Number.isFinite(cessRate) ||
    cessRate < 0 ||
    cessRate > 100
  ) {
    return { ok: false, status: 422, message: "GST and Cess rates must be between 0 and 100." };
  }
  if (taxClassification !== "TAXABLE" && (igstRate > 0 || cgstRate > 0 || sgstRate > 0)) {
    return {
      ok: false,
      status: 422,
      message: "Exempt, Zero-Rated, and Non-GST slabs must have 0% GST rate.",
    };
  }

  const effectiveFrom = body?.effectiveFrom
    ? new Date(body.effectiveFrom).toISOString()
    : new Date().toISOString();
  const effectiveTo = body?.effectiveTo ? new Date(body.effectiveTo).toISOString() : null;

  const res = await executeAdminGraphql(
    `mutation CreateGstRate($businessId: UUID!, $hsnSacCode: String!, $taxClassification: String!, $cgstRate: Float!, $sgstRate: Float!, $igstRate: Float!, $cessRate: Float!, $isReverseCharge: Boolean!, $effectiveFrom: Timestamp!, $effectiveTo: Timestamp, $isActive: Boolean!, $updatedAt: Timestamp!) {
      gstRateMaster_insert(data: {
        businessId: $businessId
        hsnSacCode: $hsnSacCode
        taxClassification: $taxClassification
        cgstRate: $cgstRate
        sgstRate: $sgstRate
        igstRate: $igstRate
        cessRate: $cessRate
        isReverseCharge: $isReverseCharge
        effectiveFrom: $effectiveFrom
        effectiveTo: $effectiveTo
        isActive: $isActive
        updatedAt: $updatedAt
      })
    }`,
    {
      businessId,
      hsnSacCode,
      taxClassification,
      cgstRate,
      sgstRate,
      igstRate,
      cessRate,
      isReverseCharge: Boolean(body?.isReverseCharge),
      effectiveFrom,
      effectiveTo,
      isActive: body?.isActive !== false,
      updatedAt: new Date().toISOString(),
    }
  );
  return { ok: true, id: res?.gstRateMaster_insert?.id || null };
}

// ============================================================================
// INPUT TAX CREDIT (ITC) LEDGER & GSTR-2B RECONCILIATION
// ============================================================================

export async function listItcEntries(businessId, filters = {}) {
  const data = await executeAdminGraphql(
    `query ListItcEntries($businessId: UUID!) {
      gstItcEntries(where: { businessId: { eq: $businessId } }) {
        id businessId branchId purchaseOrderId supplierGstin supplierName
        invoiceNumber invoiceDate itcPeriod taxableAmount igstAmount cgstAmount
        sgstAmount cessAmount eligibilityStatus blockedReason gstr2bStatus
        utilizedAmount reversedAmount createdAt updatedAt
      }
    }`,
    { businessId }
  );
  let entries = data?.gstItcEntries || [];
  if (filters.branchId && filters.branchId !== "all") {
    entries = entries.filter((e) => e.branchId === filters.branchId);
  }
  if (filters.eligibilityStatus && filters.eligibilityStatus !== "ALL") {
    entries = entries.filter((e) => e.eligibilityStatus === filters.eligibilityStatus);
  }
  if (filters.itcPeriod) {
    entries = entries.filter((e) => e.itcPeriod === filters.itcPeriod);
  }
  return entries.sort((a, b) => String(b.invoiceDate).localeCompare(String(a.invoiceDate)));
}

export async function recordPurchaseItcEntry(businessId, input) {
  const supplierGstin = input?.supplierGstin ? String(input.supplierGstin).trim().toUpperCase() : null;
  const hasValidSupplierGstin = Boolean(supplierGstin && isValidGstin(supplierGstin));
  const eligibilityStatus =
    input?.eligibilityStatus ||
    (hasValidSupplierGstin ? "ELIGIBLE" : "INELIGIBLE");
  const blockedReason =
    input?.blockedReason ||
    (!hasValidSupplierGstin ? "Supplier GSTIN missing or invalid (Sec 16 CGST Act)" : null);

  const invDate = input?.invoiceDate ? new Date(input.invoiceDate) : new Date();
  const itcPeriod =
    input?.itcPeriod ||
    `${String(invDate.getMonth() + 1).padStart(2, "0")}-${invDate.getFullYear()}`;

  const res = await executeAdminGraphql(
    `mutation InsertItcEntry($businessId: UUID!, $branchId: UUID, $purchaseOrderId: UUID, $supplierGstin: String, $supplierName: String, $invoiceNumber: String!, $invoiceDate: Timestamp!, $itcPeriod: String!, $taxableAmount: Float!, $igstAmount: Float!, $cgstAmount: Float!, $sgstAmount: Float!, $cessAmount: Float!, $eligibilityStatus: String!, $blockedReason: String, $gstr2bStatus: String!, $updatedAt: Timestamp!) {
      gstItcEntry_insert(data: {
        businessId: $businessId
        branchId: $branchId
        purchaseOrderId: $purchaseOrderId
        supplierGstin: $supplierGstin
        supplierName: $supplierName
        invoiceNumber: $invoiceNumber
        invoiceDate: $invoiceDate
        itcPeriod: $itcPeriod
        taxableAmount: $taxableAmount
        igstAmount: $igstAmount
        cgstAmount: $cgstAmount
        sgstAmount: $sgstAmount
        cessAmount: $cessAmount
        eligibilityStatus: $eligibilityStatus
        blockedReason: $blockedReason
        gstr2bStatus: $gstr2bStatus
        utilizedAmount: 0
        reversedAmount: 0
        updatedAt: $updatedAt
      })
    }`,
    {
      businessId,
      branchId: input?.branchId || null,
      purchaseOrderId: input?.purchaseOrderId || null,
      supplierGstin,
      supplierName: input?.supplierName || null,
      invoiceNumber: String(input?.invoiceNumber || "PUR-INV"),
      invoiceDate: invDate.toISOString(),
      itcPeriod,
      taxableAmount: round2(input?.taxableAmount || 0),
      igstAmount: round2(input?.igstAmount || 0),
      cgstAmount: round2(input?.cgstAmount || 0),
      sgstAmount: round2(input?.sgstAmount || 0),
      cessAmount: round2(input?.cessAmount || 0),
      eligibilityStatus,
      blockedReason,
      gstr2bStatus: input?.gstr2bStatus || "PENDING",
      updatedAt: new Date().toISOString(),
    }
  );
  return res?.gstItcEntry_insert?.id || null;
}

export async function updateItcEntryStatus(businessId, entryId, patch) {
  const existingData = await executeAdminGraphql(
    `query GetItcEntry($id: UUID!) {
      gstItcEntry(id: $id) {
        id businessId eligibilityStatus blockedReason gstr2bStatus utilizedAmount reversedAmount
      }
    }`,
    { id: entryId }
  );
  const entry = existingData?.gstItcEntry;
  if (!entry || entry.businessId !== businessId) {
    return { ok: false, status: 404, message: "ITC entry not found." };
  }

  const eligibilityStatus = patch?.eligibilityStatus || entry.eligibilityStatus;
  const gstr2bStatus = patch?.gstr2bStatus || entry.gstr2bStatus;
  const blockedReason =
    patch?.blockedReason !== undefined ? patch.blockedReason : entry.blockedReason;
  const reversedAmount =
    patch?.reversedAmount !== undefined
      ? round2(patch.reversedAmount)
      : entry.reversedAmount;

  await executeAdminGraphql(
    `mutation UpdateItcEntry($id: UUID!, $eligibilityStatus: String!, $blockedReason: String, $gstr2bStatus: String!, $reversedAmount: Float!, $updatedAt: Timestamp!) {
      gstItcEntry_update(id: $id, data: {
        eligibilityStatus: $eligibilityStatus
        blockedReason: $blockedReason
        gstr2bStatus: $gstr2bStatus
        reversedAmount: $reversedAmount
        updatedAt: $updatedAt
      })
    }`,
    {
      id: entryId,
      eligibilityStatus,
      blockedReason,
      gstr2bStatus,
      reversedAmount,
      updatedAt: new Date().toISOString(),
    }
  );
  return { ok: true };
}

// ============================================================================
// CREDIT & DEBIT NOTES
// ============================================================================

export async function listGstNotes(businessId) {
  const data = await executeAdminGraphql(
    `query ListGstNotes($businessId: UUID!) {
      gstNotes(where: { businessId: { eq: $businessId } }) {
        id businessId branchId noteType sourceType noteNumber originalInvoiceNumber
        originalSaleOrderId originalPurchaseOrderId supplierGstin placeOfSupplyState
        supplyType taxableAmount cgstAmount sgstAmount igstAmount cessAmount totalAmount
        reason issuedAt createdAt
      }
    }`,
    { businessId }
  );
  return (data?.gstNotes || []).sort((a, b) =>
    String(b.issuedAt).localeCompare(String(a.issuedAt))
  );
}

export async function issueGstNote(businessId, input) {
  const existing = await listGstNotes(businessId);
  const noteType = input?.noteType === "DEBIT_NOTE" ? "DEBIT_NOTE" : "CREDIT_NOTE";
  const prefix = noteType === "DEBIT_NOTE" ? "DN" : "CN";
  const noteNumber =
    input?.noteNumber || formatStatutoryDocumentNumber(prefix, existing.length + 1);

  const res = await executeAdminGraphql(
    `mutation CreateGstNote($businessId: UUID!, $branchId: UUID, $noteType: String!, $sourceType: String!, $noteNumber: String!, $originalInvoiceNumber: String!, $originalSaleOrderId: UUID, $originalPurchaseOrderId: UUID, $supplierGstin: String, $placeOfSupplyState: String, $supplyType: String!, $taxableAmount: Float!, $cgstAmount: Float!, $sgstAmount: Float!, $igstAmount: Float!, $cessAmount: Float!, $totalAmount: Float!, $reason: String, $issuedAt: Timestamp!) {
      gstNote_insert(data: {
        businessId: $businessId
        branchId: $branchId
        noteType: $noteType
        sourceType: $sourceType
        noteNumber: $noteNumber
        originalInvoiceNumber: $originalInvoiceNumber
        originalSaleOrderId: $originalSaleOrderId
        originalPurchaseOrderId: $originalPurchaseOrderId
        supplierGstin: $supplierGstin
        placeOfSupplyState: $placeOfSupplyState
        supplyType: $supplyType
        taxableAmount: $taxableAmount
        cgstAmount: $cgstAmount
        sgstAmount: $sgstAmount
        igstAmount: $igstAmount
        cessAmount: $cessAmount
        totalAmount: $totalAmount
        reason: $reason
        issuedAt: $issuedAt
      })
    }`,
    {
      businessId,
      branchId: input?.branchId || null,
      noteType,
      sourceType: input?.sourceType || "SALE_RETURN",
      noteNumber,
      originalInvoiceNumber: String(input?.originalInvoiceNumber || ""),
      originalSaleOrderId: input?.originalSaleOrderId || null,
      originalPurchaseOrderId: input?.originalPurchaseOrderId || null,
      supplierGstin: input?.supplierGstin || null,
      placeOfSupplyState: input?.placeOfSupplyState || null,
      supplyType: input?.supplyType || "INTRA_STATE",
      taxableAmount: round2(input?.taxableAmount || 0),
      cgstAmount: round2(input?.cgstAmount || 0),
      sgstAmount: round2(input?.sgstAmount || 0),
      igstAmount: round2(input?.igstAmount || 0),
      cessAmount: round2(input?.cessAmount || 0),
      totalAmount: round2(input?.totalAmount || 0),
      reason: input?.reason ? String(input.reason).slice(0, 255) : null,
      issuedAt: new Date().toISOString(),
    }
  );
  return { id: res?.gstNote_insert?.id || null, noteNumber };
}

// ============================================================================
// GST REPORTS, GSTR-1 / GSTR-3B PREPARATION & GSP COMPLIANCE RECORDS
// ============================================================================

export async function generateGstComplianceReports(businessId, filters = {}) {
  const data = await executeAdminGraphql(
    `query GstReportingSnapshot($businessId: UUID!) {
      saleOrders(where: { businessId: { eq: $businessId } }) {
        id branchId saleNumber invoiceNumber customerName status
        subtotalAmount discountAmount taxableAmount taxAmount
        cgstAmount sgstAmount igstAmount cessAmount totalAmount
        supplierGstin supplierState placeOfSupplyState supplyType
        transactionType isReverseCharge soldAt
      }
      saleItems(where: { businessId: { eq: $businessId } }) {
        id saleOrderId hsnCode taxClassification taxableValue
        taxRate cgstAmount sgstAmount igstAmount cessAmount taxAmount lineTotal
      }
      purchaseOrders(where: { businessId: { eq: $businessId } }) {
        id branchId purchaseNumber referenceNumber status
        subtotalAmount discountAmount taxAmount totalAmount purchaseDate createdAt updatedAt
        supplier { id companyName taxIdentifier state }
      }
      gstItcEntries(where: { businessId: { eq: $businessId } }) {
        id branchId purchaseOrderId supplierGstin supplierName invoiceNumber invoiceDate itcPeriod
        taxableAmount igstAmount cgstAmount sgstAmount cessAmount
        eligibilityStatus blockedReason gstr2bStatus utilizedAmount reversedAmount
      }
      gstNotes(where: { businessId: { eq: $businessId } }) {
        id branchId noteType sourceType noteNumber originalInvoiceNumber
        supplierGstin placeOfSupplyState supplyType taxableAmount
        cgstAmount sgstAmount igstAmount cessAmount totalAmount issuedAt
      }
      gstRegistrations(where: { businessId: { eq: $businessId } }) {
        id gstin legalName state registrationType isDefault isActive
      }
      branches(where: { businessId: { eq: $businessId } }) {
        id code name state gstRegistrationId isActive
      }
    }`,
    { businessId }
  );

  const fromMs = filters.fromDate ? new Date(filters.fromDate).getTime() : null;
  const toMs = filters.toDate ? new Date(filters.toDate).getTime() + 86400000 - 1 : null;

  let sales = (data?.saleOrders || []).filter((s) => s.status !== "CANCELLED");
  if (filters.branchId && filters.branchId !== "all") {
    sales = sales.filter((s) => s.branchId === filters.branchId);
  }
  if (filters.gstin && filters.gstin !== "ALL") {
    sales = sales.filter((s) => s.supplierGstin === filters.gstin);
  }
  if (fromMs) sales = sales.filter((s) => new Date(s.soldAt).getTime() >= fromMs);
  if (toMs) sales = sales.filter((s) => new Date(s.soldAt).getTime() <= toMs);

  const saleIds = new Set(sales.map((s) => s.id));
  const saleItems = (data?.saleItems || []).filter((i) => saleIds.has(i.saleOrderId));

  let purchases = (data?.purchaseOrders || []).filter((p) => p.status !== "CANCELLED");
  let itcEntries = data?.gstItcEntries || [];
  let notes = data?.gstNotes || [];
  if (filters.branchId && filters.branchId !== "all") {
    purchases = purchases.filter((p) => p.branchId === filters.branchId);
    itcEntries = itcEntries.filter((e) => e.branchId === filters.branchId);
    notes = notes.filter((n) => n.branchId === filters.branchId);
  }
  if (fromMs) {
    purchases = purchases.filter(
      (p) => new Date(p.purchaseDate || p.createdAt).getTime() >= fromMs
    );
    itcEntries = itcEntries.filter(
      (e) => !e.invoiceDate || new Date(e.invoiceDate).getTime() >= fromMs
    );
    notes = notes.filter(
      (n) => !n.issuedAt || new Date(n.issuedAt).getTime() >= fromMs
    );
  }
  if (toMs) {
    purchases = purchases.filter(
      (p) => new Date(p.purchaseDate || p.createdAt).getTime() <= toMs
    );
    itcEntries = itcEntries.filter(
      (e) => !e.invoiceDate || new Date(e.invoiceDate).getTime() <= toMs
    );
    notes = notes.filter(
      (n) => !n.issuedAt || new Date(n.issuedAt).getTime() <= toMs
    );
  }

  const itcByPurchaseOrderId = new Map();
  for (const entry of itcEntries) {
    if (entry.purchaseOrderId && !itcByPurchaseOrderId.has(entry.purchaseOrderId)) {
      itcByPurchaseOrderId.set(entry.purchaseOrderId, entry);
    }
  }

  const purchaseRegister = purchases.map((p) => {
    const linkedItc = itcByPurchaseOrderId.get(p.id) || null;
    return {
      ...p,
      supplierInvoiceNumber: linkedItc?.invoiceNumber || p.referenceNumber || null,
      supplierInvoiceDate: linkedItc?.invoiceDate || null,
    };
  });

  const outputSummary = {
    invoiceCount: sales.length,
    taxableValue: sumMoney(sales.map((s) => s.taxableAmount)),
    cgstAmount: sumMoney(sales.map((s) => s.cgstAmount)),
    sgstAmount: sumMoney(sales.map((s) => s.sgstAmount)),
    igstAmount: sumMoney(sales.map((s) => s.igstAmount)),
    cessAmount: sumMoney(sales.map((s) => s.cessAmount)),
    totalTaxAmount: sumMoney(sales.map((s) => s.taxAmount)),
    totalInvoiceValue: sumMoney(sales.map((s) => s.totalAmount)),
  };

  const eligibleItc = itcEntries.filter((e) => e.eligibilityStatus === "ELIGIBLE");
  const itcSummary = {
    totalEntries: itcEntries.length,
    eligibleCgst: sumMoney(eligibleItc.map((e) => e.cgstAmount)),
    eligibleSgst: sumMoney(eligibleItc.map((e) => e.sgstAmount)),
    eligibleIgst: sumMoney(eligibleItc.map((e) => e.igstAmount)),
    eligibleCess: sumMoney(eligibleItc.map((e) => e.cessAmount)),
    reversedAmount: sumMoney(itcEntries.map((e) => e.reversedAmount)),
    ineligibleCount: itcEntries.filter((e) => e.eligibilityStatus !== "ELIGIBLE").length,
    gstr2bMatchedCount: itcEntries.filter((e) => e.gstr2bStatus === "MATCHED").length,
  };

  const hsnMap = new Map();
  for (const item of saleItems) {
    const key = `${item.hsnCode || "UNSPECIFIED"}|${item.taxRate || 0}`;
    const row = hsnMap.get(key) || {
      hsnCode: item.hsnCode || "UNSPECIFIED",
      taxRate: Number(item.taxRate || 0),
      taxableValue: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      cessAmount: 0,
      totalTax: 0,
    };
    row.taxableValue = round2(row.taxableValue + Number(item.taxableValue || 0));
    row.cgstAmount = round2(row.cgstAmount + Number(item.cgstAmount || 0));
    row.sgstAmount = round2(row.sgstAmount + Number(item.sgstAmount || 0));
    row.igstAmount = round2(row.igstAmount + Number(item.igstAmount || 0));
    row.cessAmount = round2(row.cessAmount + Number(item.cessAmount || 0));
    row.totalTax = round2(row.totalTax + Number(item.taxAmount || 0));
    hsnMap.set(key, row);
  }

  const stateMap = new Map();
  for (const s of sales) {
    const st = s.placeOfSupplyState || s.supplierState || "UNSPECIFIED";
    const row = stateMap.get(st) || {
      state: st,
      supplyType: s.supplyType || "INTRA_STATE",
      invoiceCount: 0,
      taxableValue: 0,
      totalTax: 0,
      totalValue: 0,
    };
    row.invoiceCount += 1;
    row.taxableValue = round2(row.taxableValue + Number(s.taxableAmount || 0));
    row.totalTax = round2(row.totalTax + Number(s.taxAmount || 0));
    row.totalValue = round2(row.totalValue + Number(s.totalAmount || 0));
    stateMap.set(st, row);
  }

  const netPayable3B = {
    igstPayable: round2(Math.max(0, outputSummary.igstAmount - itcSummary.eligibleIgst)),
    cgstPayable: round2(Math.max(0, outputSummary.cgstAmount - itcSummary.eligibleCgst)),
    sgstPayable: round2(Math.max(0, outputSummary.sgstAmount - itcSummary.eligibleSgst)),
    cessPayable: round2(Math.max(0, outputSummary.cessAmount - itcSummary.eligibleCess)),
  };

  return {
    outputSummary,
    itcSummary,
    netPayable3B,
    hsnSummary: [...hsnMap.values()],
    stateWiseSales: [...stateMap.values()],
    salesRegister: sales,
    purchaseRegister,
    itcEntries,
    notes,
    registrations: data?.gstRegistrations || [],
    branches: data?.branches || [],
  };
}

export async function listComplianceRecords(businessId, recordType = null) {
  const data = await executeAdminGraphql(
    `query ListComplianceRecords($businessId: UUID!) {
      gstComplianceRecords(where: { businessId: { eq: $businessId } }) {
        id businessId recordType periodKey gstin referenceId idempotencyKey
        status payloadJson responseJson errorMessage retryCount createdAt updatedAt
      }
    }`,
    { businessId }
  );
  let rows = data?.gstComplianceRecords || [];
  if (recordType) {
    rows = rows.filter((r) => r.recordType === recordType);
  }
  return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/**
 * Prepare & persist an idempotent GSP submission payload for GSTR-1, GSTR-3B, E-Invoice, or E-Way Bill.
 * Uses configured GSP gateway when GST_GSP_API_URL is set; otherwise stores VALIDATED draft ready for GSP dispatch.
 */
export async function queueComplianceSubmission(businessId, input) {
  const recordType = String(input?.recordType || "GSTR1").trim().toUpperCase();
  const gstin = String(input?.gstin || "").trim().toUpperCase();
  if (!isValidGstin(gstin)) {
    return { ok: false, status: 422, message: "Valid supplier GSTIN is required." };
  }
  const idempotencyKey =
    String(input?.idempotencyKey || "").trim() ||
    `${recordType}-${gstin}-${input?.periodKey || "CURRENT"}-${crypto.randomUUID().slice(0, 8)}`;

  const existing = await executeAdminGraphql(
    `query FindComplianceByKey($businessId: UUID!, $idempotencyKey: String!) {
      gstComplianceRecords(where: { _and: [{ businessId: { eq: $businessId } }, { idempotencyKey: { eq: $idempotencyKey } }] }, limit: 1) {
        id status
      }
    }`,
    { businessId, idempotencyKey }
  );
  if (existing?.gstComplianceRecords?.length > 0) {
    return { ok: false, status: 409, message: "Duplicate compliance request (idempotencyKey already exists)." };
  }

  const gspConfigured = Boolean(process.env.GST_GSP_API_URL && process.env.GST_GSP_CLIENT_ID);
  const status = gspConfigured ? "QUEUED" : "VALIDATED";
  const errorMessage = gspConfigured
    ? null
    : "Prepared & validated locally. Configure GST_GSP_API_URL and GSP credentials to transmit to GSTN/NIC.";

  const res = await executeAdminGraphql(
    `mutation InsertCompliance($businessId: UUID!, $recordType: String!, $periodKey: String, $gstin: String!, $referenceId: UUID, $idempotencyKey: String!, $status: String!, $payloadJson: String, $errorMessage: String, $updatedAt: Timestamp!) {
      gstComplianceRecord_insert(data: {
        businessId: $businessId
        recordType: $recordType
        periodKey: $periodKey
        gstin: $gstin
        referenceId: $referenceId
        idempotencyKey: $idempotencyKey
        status: $status
        payloadJson: $payloadJson
        errorMessage: $errorMessage
        retryCount: 0
        updatedAt: $updatedAt
      })
    }`,
    {
      businessId,
      recordType,
      periodKey: input?.periodKey || null,
      gstin,
      referenceId: input?.referenceId || null,
      idempotencyKey,
      status,
      payloadJson: input?.payload ? JSON.stringify(input.payload) : null,
      errorMessage,
      updatedAt: new Date().toISOString(),
    }
  );
  return { ok: true, id: res?.gstComplianceRecord_insert?.id || null, status, gspConfigured };
}
