import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { spreadsheetText } from "@/lib/reports/validation";
import { listPaymentIntentsForBusiness } from "./intentService";
import { CONFIRMATION_TYPES, PAYMENT_INTENT_STATES } from "./constants";

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

const Q_PAYMENT_RECON_DATA = `
  query GetPaymentReconData($businessId: UUID!) {
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
    }
    saleOrders(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      saleNumber
      invoiceNumber
      status
      paymentStatus
      totalAmount
      paidAmount
      refundedAmount
      soldAt
      branch {
        id
        code
        name
      }
    }
    salePayments(where: { businessId: { eq: $businessId } }) {
      id
      saleOrderId
      amount
      paymentMethod
      referenceNumber
      paidAt
    }
    saleReturns(where: { businessId: { eq: $businessId } }) {
      id
      saleOrderId
      refundAmount
      refundMethod
      refundStatus
      reason
      returnedAt
    }
  }
`;

export async function buildPaymentReconciliationReport(
  businessId,
  { fromDate = "", toDate = "", branchId = "all", method = "ALL", restrictToAuthorized = false, authorizedBranchIds = [] } = {}
) {
  const [data, intents] = await Promise.all([
    executeAdminGraphql(Q_PAYMENT_RECON_DATA, { businessId }),
    listPaymentIntentsForBusiness(businessId, { limit: 200 }),
  ]);

  const authSet = new Set(authorizedBranchIds || []);
  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00.000Z`).getTime() : null;
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999Z`).getTime() : null;

  const salesById = new Map();
  const branchMap = new Map((data?.branches || []).map((b) => [b.id, b]));

  const filteredSales = (data?.saleOrders || []).filter((s) => {
    if (restrictToAuthorized && !authSet.has(s.branchId)) return false;
    if (branchId && branchId !== "all" && s.branchId !== branchId) return false;
    const t = new Date(s.soldAt || s.createdAt).getTime();
    if (fromMs && t < fromMs) return false;
    if (toMs && t > toMs) return false;
    return true;
  });

  for (const s of filteredSales) {
    salesById.set(s.id, s);
  }

  const intentByRef = new Map();
  for (const it of intents) {
    if (it.providerPaymentId) intentByRef.set(it.providerPaymentId, it);
    if (it.txnRef) intentByRef.set(it.txnRef, it);
  }

  const totals = {
    totalCollected: 0,
    cash: 0,
    upi: 0,
    debitCard: 0,
    creditCard: 0,
    cardOther: 0,
    bankTransfer: 0,
    other: 0,
    manualConfirmedAmount: 0,
    providerVerifiedAmount: 0,
    simulatedAmount: 0,
    manualCount: 0,
    providerVerifiedCount: 0,
    pendingCount: 0,
    failedCount: 0,
    expiredCount: 0,
    refundedAmount: 0,
    refundCount: 0,
    mismatchCount: 0,
  };

  const byBranch = new Map();
  const byCounter = new Map();
  const transactions = [];
  const paymentSumBySale = new Map();

  for (const p of data?.salePayments || []) {
    const sale = salesById.get(p.saleOrderId);
    if (!sale) continue;
    const m = String(p.paymentMethod || "OTHER").toUpperCase();
    if (method && method !== "ALL" && m !== method) continue;

    const amt = round2(p.amount);
    paymentSumBySale.set(sale.id, round2((paymentSumBySale.get(sale.id) || 0) + amt));

    const matchedIntent = p.referenceNumber ? intentByRef.get(p.referenceNumber) : null;
    const confirmationType = matchedIntent?.confirmationType || CONFIRMATION_TYPES.MANUAL_CONFIRMED;

    totals.totalCollected = round2(totals.totalCollected + amt);
    if (m === "CASH") totals.cash = round2(totals.cash + amt);
    else if (m === "UPI") totals.upi = round2(totals.upi + amt);
    else if (m === "DEBIT_CARD") totals.debitCard = round2(totals.debitCard + amt);
    else if (m === "CREDIT_CARD") totals.creditCard = round2(totals.creditCard + amt);
    else if (m === "CARD") totals.cardOther = round2(totals.cardOther + amt);
    else if (m === "BANK_TRANSFER") totals.bankTransfer = round2(totals.bankTransfer + amt);
    else totals.other = round2(totals.other + amt);

    if (confirmationType === CONFIRMATION_TYPES.PROVIDER_VERIFIED) {
      totals.providerVerifiedAmount = round2(totals.providerVerifiedAmount + amt);
      totals.providerVerifiedCount += 1;
    } else if (confirmationType === CONFIRMATION_TYPES.SIMULATED_DEV) {
      totals.simulatedAmount = round2(totals.simulatedAmount + amt);
    } else {
      totals.manualConfirmedAmount = round2(totals.manualConfirmedAmount + amt);
      totals.manualCount += 1;
    }

    const br = branchMap.get(sale.branchId) || { id: sale.branchId, code: "—", name: "Unknown" };
    if (!byBranch.has(sale.branchId)) {
      byBranch.set(sale.branchId, {
        branchId: sale.branchId,
        branchCode: br.code,
        branchName: br.name,
        totalCollected: 0,
        cash: 0,
        upi: 0,
        card: 0,
        bankTransfer: 0,
        count: 0,
      });
    }
    const brAgg = byBranch.get(sale.branchId);
    brAgg.totalCollected = round2(brAgg.totalCollected + amt);
    if (m === "CASH") brAgg.cash = round2(brAgg.cash + amt);
    else if (m === "UPI") brAgg.upi = round2(brAgg.upi + amt);
    else if (m === "DEBIT_CARD" || m === "CREDIT_CARD" || m === "CARD") brAgg.card = round2(brAgg.card + amt);
    else if (m === "BANK_TRANSFER") brAgg.bankTransfer = round2(brAgg.bankTransfer + amt);
    brAgg.count += 1;

    const cKey = matchedIntent?.counterId || "UNASSIGNED";
    if (!byCounter.has(cKey)) {
      byCounter.set(cKey, { counterId: cKey, totalCollected: 0, count: 0 });
    }
    const cAgg = byCounter.get(cKey);
    cAgg.totalCollected = round2(cAgg.totalCollected + amt);
    cAgg.count += 1;

    transactions.push({
      id: p.id,
      saleOrderId: sale.id,
      saleNumber: sale.saleNumber,
      invoiceNumber: sale.invoiceNumber,
      branchId: sale.branchId,
      branchName: br.name,
      paymentMethod: m,
      amount: amt,
      referenceNumber: p.referenceNumber || null,
      confirmationType,
      settlementStatus: confirmationType === CONFIRMATION_TYPES.PROVIDER_VERIFIED ? "SETTLEMENT_ELIGIBLE" : "MANUAL_LEDGER",
      paidAt: p.paidAt,
    });
  }

  for (const r of data?.saleReturns || []) {
    const sale = salesById.get(r.saleOrderId);
    if (!sale) continue;
    totals.refundedAmount = round2(totals.refundedAmount + Number(r.refundAmount || 0));
    totals.refundCount += 1;
  }

  for (const it of intents) {
    if (restrictToAuthorized && !authSet.has(it.branchId)) continue;
    if (branchId && branchId !== "all" && it.branchId !== branchId) continue;
    const t = new Date(it.createdAt).getTime();
    if (fromMs && t < fromMs) continue;
    if (toMs && t > toMs) continue;
    if (it.state === PAYMENT_INTENT_STATES.PENDING || it.state === PAYMENT_INTENT_STATES.PROCESSING) totals.pendingCount += 1;
    else if (it.state === PAYMENT_INTENT_STATES.FAILED) totals.failedCount += 1;
    else if (it.state === PAYMENT_INTENT_STATES.EXPIRED) totals.expiredCount += 1;
  }

  const mismatches = [];
  for (const sale of filteredSales) {
    const sumPayments = paymentSumBySale.get(sale.id) || 0;
    const recordedPaid = round2(sale.paidAmount || 0);
    if (Math.abs(sumPayments - recordedPaid) > 0.05 && method === "ALL") {
      mismatches.push({
        saleOrderId: sale.id,
        saleNumber: sale.saleNumber,
        recordedPaidAmount: recordedPaid,
        sumOfPaymentRows: sumPayments,
        difference: round2(recordedPaid - sumPayments),
      });
    }
  }
  totals.mismatchCount = mismatches.length;

  return {
    summary: totals,
    byBranch: Array.from(byBranch.values()),
    byCounter: Array.from(byCounter.values()),
    mismatches,
    transactions: transactions.sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt))),
    intents: intents
      .filter((it) => {
        if (restrictToAuthorized && !authSet.has(it.branchId)) return false;
        if (branchId && branchId !== "all" && it.branchId !== branchId) return false;
        return true;
      })
      .slice(0, 50),
  };
}

export function buildPaymentReconciliationCsv(report) {
  const headers = [
    "Sale Number",
    "Invoice Number",
    "Branch",
    "Method",
    "Amount",
    "Reference",
    "Confirmation Type",
    "Settlement Status",
    "Paid At",
  ];
  const rows = (report?.transactions || []).map((tx) =>
    [
      spreadsheetText(tx.saleNumber),
      spreadsheetText(tx.invoiceNumber),
      spreadsheetText(tx.branchName),
      spreadsheetText(tx.paymentMethod),
      Number(tx.amount || 0).toFixed(2),
      spreadsheetText(tx.referenceNumber || ""),
      spreadsheetText(tx.confirmationType),
      spreadsheetText(tx.settlementStatus),
      spreadsheetText(tx.paidAt || ""),
    ].join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}
