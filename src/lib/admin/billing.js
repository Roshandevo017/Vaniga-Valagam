import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { recordPlatformAudit } from "@/lib/admin/service";
import { buildSimplePdfBuffer } from "@/lib/admin/pdf";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import {
  extractInclusivePaise,
  fromPaise,
  round2,
  splitCgstSgstPaise,
  toPaise,
} from "@/lib/gst/gst-rounding";
import { determinePlaceOfSupply } from "@/lib/gst/gst-place-of-supply";

export function isSimulatedPaymentProvider(provider) {
  const norm = String(provider || "").trim().toUpperCase();
  return norm === "MOCK_SANDBOX" || norm.startsWith("MOCK_") || norm === "RAZORPAY_TEST";
}

function numberToIndianWords(amount) {
  const num = Math.max(0, Number(amount || 0));
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigits = (n) => {
    if (n === 0) return "";
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ""}`;
  };

  const threeDigits = (n) => {
    if (n === 0) return "";
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? `${ones[h]} Hundred${rem ? " " : ""}` : ""}${twoDigits(rem)}`;
  };

  const convertInt = (n) => {
    if (n === 0) return "Zero";
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const rest = n % 1000;
    const parts = [];
    if (crore) parts.push(`${twoDigits(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (rest) parts.push(threeDigits(rest));
    return parts.join(" ");
  };

  const rupeeWords = `${convertInt(rupees)} Rupees`;
  const paiseWords = paise > 0 ? ` and ${twoDigits(paise)} Paise` : "";
  return `${rupeeWords}${paiseWords} Only`;
}

const UUID_REGEX = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i;

function isValidUuid(v) {
  return typeof v === "string" && UUID_REGEX.test(v.trim());
}

/**
 * Deduplicates payment records and computes verified revenue & status totals.
 * Shared by /admin Platform Overview, /admin/revenue, and /admin/billing so totals always match.
 *
 * Rules:
 * - Never count free trials or ₹0 FREE_PLAN payments as paid revenue.
 * - Never count pending or failed transactions as collected revenue.
 * - Never count simulated/sandbox providers (MOCK_SANDBOX, RAZORPAY_TEST) as real collected revenue.
 * - Never count duplicate payment IDs or duplicate verified providerPaymentIds.
 */
export function calculateBillingSummary(
  payments = [],
  { fromDate = "", toDate = "", invoices = [], refunds = [] } = {}
) {
  const seenIds = new Set();
  const seenVerifiedProviderIds = new Set();
  const deduped = [];

  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00.000Z`).getTime() : null;
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999Z`).getTime() : null;

  for (const p of payments || []) {
    if (!p?.id || seenIds.has(p.id)) continue;
    seenIds.add(p.id);

    const status = String(p.status || "").toUpperCase();
    const providerPayId = p.providerPaymentId ? String(p.providerPaymentId).trim() : "";
    if (status === "VERIFIED" && providerPayId) {
      const key = `${String(p.provider || "").toUpperCase()}::${providerPayId}`;
      if (seenVerifiedProviderIds.has(key)) continue;
      seenVerifiedProviderIds.add(key);
    }

    const dateVal = p.verifiedAt || p.createdAt;
    if (fromMs !== null && dateVal && new Date(dateVal).getTime() < fromMs) continue;
    if (toMs !== null && dateVal && new Date(dateVal).getTime() > toMs) continue;

    deduped.push(p);
  }

  const invoiceByPaymentId = new Map();
  for (const inv of invoices || []) {
    if (inv?.paymentId && !invoiceByPaymentId.has(inv.paymentId)) {
      invoiceByPaymentId.set(inv.paymentId, inv);
    }
  }

  let totalVerifiedPaise = 0n;
  let revenueExclGstPaise = 0n;
  let gstCollectedPaise = 0n;
  let verifiedCount = 0;
  let simulatedPaise = 0n;
  let simulatedCount = 0;
  let simulatedTaxPaise = 0n;
  let pendingPaise = 0n;
  let pendingCount = 0;
  let failedPaise = 0n;
  let failedCount = 0;
  let refundedCount = 0;
  let cancelledCount = 0;
  let freeVerifiedCount = 0;
  let currency = process.env.PLATFORM_CURRENCY || "INR";

  for (const p of deduped) {
    const amount = Number(p.amount || 0);
    const amtPaise = toPaise(amount);
    const status = String(p.status || "").toUpperCase();
    const providerNorm = String(p.provider || "").trim().toUpperCase();
    const isSimulated = isSimulatedPaymentProvider(providerNorm);
    const isFree = providerNorm === "FREE_PLAN" || amount <= 0;
    if (p.currency) currency = String(p.currency).toUpperCase();

    if (status === "VERIFIED") {
      if (isFree) {
        freeVerifiedCount++;
      } else if (isSimulated) {
        // Never count simulated/mock transactions as real SaaS revenue
        simulatedPaise += amtPaise;
        simulatedCount++;
        const simInv = invoiceByPaymentId.get(p.id);
        if (simInv && simInv.taxAmount != null) {
          simulatedTaxPaise += toPaise(simInv.taxAmount);
        }
      } else {
        totalVerifiedPaise += amtPaise;
        verifiedCount++;
        const inv = invoiceByPaymentId.get(p.id);
        if (inv && inv.subtotalAmount != null && inv.taxAmount != null) {
          revenueExclGstPaise += toPaise(inv.subtotalAmount);
          gstCollectedPaise += toPaise(inv.taxAmount);
        } else {
          revenueExclGstPaise += amtPaise;
        }
      }
    } else if (status === "PENDING") {
      pendingPaise += amtPaise;
      pendingCount++;
    } else if (status === "FAILED") {
      failedPaise += amtPaise;
      failedCount++;
    } else if (status === "REFUNDED") {
      refundedCount++;
    } else if (status === "CANCELLED") {
      cancelledCount++;
    }
  }

  let refundedPaise = 0n;
  let processedRefundsCount = 0;
  for (const r of refunds || []) {
    if (String(r?.status || "").toUpperCase() !== "PROCESSED") continue;
    if (isSimulatedPaymentProvider(r?.gatewayProvider)) continue;
    const dt = r.processedAt || r.createdAt;
    if (fromMs !== null && dt && new Date(dt).getTime() < fromMs) continue;
    if (toMs !== null && dt && new Date(dt).getTime() > toMs) continue;
    refundedPaise += toPaise(r.refundAmount || 0);
    processedRefundsCount++;
  }

  const netCollectedPaise = totalVerifiedPaise > refundedPaise ? totalVerifiedPaise - refundedPaise : 0n;

  return {
    totalVerifiedRevenue: fromPaise(totalVerifiedPaise),
    totalCollectedRevenue: fromPaise(netCollectedPaise),
    revenueExcludingGst: fromPaise(revenueExclGstPaise),
    gstCollected: fromPaise(gstCollectedPaise),
    verifiedCount,
    freeVerifiedCount,
    simulatedAmount: fromPaise(simulatedPaise),
    simulatedTaxAmount: fromPaise(simulatedTaxPaise),
    simulatedCount,
    pendingAmount: fromPaise(pendingPaise),
    pendingCount,
    failedAmount: fromPaise(failedPaise),
    failedCount,
    refundedTotal: fromPaise(refundedPaise),
    refundedCount: Math.max(refundedCount, processedRefundsCount),
    cancelledCount,
    totalTransactions: deduped.length,
    currency,
    deduplicatedPayments: deduped,
  };
}

/**
 * Calculates MRR and ARR run-rate estimates from active PAID subscriptions.
 * Clearly distinct from actual collected cash revenue.
 * - Monthly paid subscription contributes its monthly price.
 * - Yearly/Annual paid subscription contributes annualPrice / 12.
 * - Trial subscriptions and ₹0 free plans contribute ₹0 to MRR/ARR.
 */
export function calculateRecurringRevenueMetrics(
  activePaidSubscriptions = [],
  plans = [],
  verifiedPayments = []
) {
  const planByCode = new Map(
    (plans || []).map((p) => [String(p.code || "").trim().toUpperCase(), p])
  );
  const realPaidBySubId = new Map();
  for (const p of verifiedPayments || []) {
    if (
      String(p?.status || "").toUpperCase() === "VERIFIED" &&
      !isSimulatedPaymentProvider(p?.provider) &&
      Number(p?.amount || 0) > 0 &&
      p?.subscriptionId
    ) {
      if (!realPaidBySubId.has(p.subscriptionId)) {
        realPaidBySubId.set(p.subscriptionId, p);
      }
    }
  }

  let mrrPaise = 0n;
  for (const sub of activePaidSubscriptions || []) {
    if (!sub || String(sub.status || "").toUpperCase() !== "ACTIVE") continue;
    const cycle = String(sub.billingCycle || "MONTHLY").trim().toUpperCase();
    const isYearly = cycle === "ANNUAL" || cycle === "YEARLY";
    const purchased = realPaidBySubId.get(sub.id);
    const plan = planByCode.get(String(sub.planCode || "").trim().toUpperCase());

    let monthlyEquivalent = 0;
    if (purchased) {
      const amt = Number(purchased.amount || 0);
      monthlyEquivalent = isYearly ? amt / 12 : amt;
    } else if (plan) {
      const monthlyP = Number(plan.price ?? plan.monthlyPrice ?? 0);
      const annualP = Number(plan.annualPrice ?? 0);
      if (isYearly) {
        monthlyEquivalent = annualP > 0 ? annualP / 12 : monthlyP;
      } else {
        monthlyEquivalent = monthlyP;
      }
    }

    if (monthlyEquivalent > 0) {
      mrrPaise += toPaise(monthlyEquivalent);
    }
  }

  const mrr = fromPaise(mrrPaise);
  const arr = fromPaise(mrrPaise * 12n);
  return { mrr, arr };
}

/**
 * Reads configured platform seller/GST details strictly from environment variables.
 * Never fabricates GSTINs, legal addresses, or tax rates.
 */
export function getPlatformGstConfig() {
  const legalName = process.env.PLATFORM_LEGAL_NAME ? String(process.env.PLATFORM_LEGAL_NAME).trim() : null;
  const legalAddress = process.env.PLATFORM_LEGAL_ADDRESS ? String(process.env.PLATFORM_LEGAL_ADDRESS).trim() : null;
  const gstin = process.env.PLATFORM_GSTIN ? String(process.env.PLATFORM_GSTIN).trim().toUpperCase() : null;
  const rawRate = process.env.PLATFORM_GST_RATE;
  const parsedRate =
    rawRate !== undefined && rawRate !== null && String(rawRate).trim() !== "" && !Number.isNaN(Number(rawRate))
      ? Number(rawRate)
      : null;

  const missingFields = [];
  if (!legalName) missingFields.push("PLATFORM_LEGAL_NAME");
  if (!legalAddress) missingFields.push("PLATFORM_LEGAL_ADDRESS");
  if (!gstin) missingFields.push("PLATFORM_GSTIN");
  if (parsedRate === null || parsedRate < 0) missingFields.push("PLATFORM_GST_RATE");

  return {
    configured: missingFields.length === 0,
    missingFields,
    legalName,
    legalAddress,
    gstin,
    gstRate: parsedRate,
    state: process.env.PLATFORM_STATE ? String(process.env.PLATFORM_STATE).trim() : null,
    phone: process.env.PLATFORM_PHONE ? String(process.env.PLATFORM_PHONE).trim() : null,
    email: process.env.PLATFORM_EMAIL || process.env.SUPPORT_EMAIL || null,
    logoUrl: process.env.PLATFORM_LOGO_URL ? String(process.env.PLATFORM_LOGO_URL).trim() : null,
    sacCode: process.env.PLATFORM_SAC_CODE ? String(process.env.PLATFORM_SAC_CODE).trim() : null,
  };
}

const Q_BILLING_DATA = `
  query PlatformBillingData {
    subscriptionPayments {
      id
      businessId
      subscriptionId
      planCode
      billingCycle
      amount
      currency
      provider
      providerOrderId
      providerPaymentId
      status
      verifiedAt
      createdAt
      business {
        id
        name
        email
        addressLine1
        city
        state
        postalCode
        country
        taxIdentifier
      }
    }
    billingInvoices {
      id
      paymentId
      invoiceNumber
      documentType
      issuedAt
    }
  }
`;

export async function listPlatformBillingAndInvoices({
  search = "",
  status = "ALL",
  method = "ALL",
  fromDate = "",
  toDate = "",
  sort = "date_desc",
  page = 1,
  pageSize = 20,
} = {}) {
  const data = await executeAdminGraphql(Q_BILLING_DATA, {});
  const rawPayments = data?.subscriptionPayments || [];
  const invoices = data?.billingInvoices || [];
  const invoiceByPaymentId = new Map(invoices.map((inv) => [inv.paymentId, inv]));

  // Summary across selected date range (independent of search/status filter so KPIs stay accurate)
  const summary = calculateBillingSummary(rawPayments, { fromDate, toDate });
  const methodsSet = new Set();

  let rows = summary.deduplicatedPayments.map((p) => {
    if (p.provider) methodsSet.add(String(p.provider).toUpperCase());
    const inv = invoiceByPaymentId.get(p.id) || null;
    const reference = p.providerPaymentId || p.providerOrderId || "-";
    return {
      id: p.id,
      businessId: p.businessId,
      businessName: p.business?.name || "Unknown Business",
      businessEmail: p.business?.email || "-",
      planCode: p.planCode,
      planLabel: formatPlanName(p.planCode),
      billingCycle: p.billingCycle,
      paymentDate: p.verifiedAt || p.createdAt,
      amount: Number(p.amount || 0),
      currency: p.currency || summary.currency,
      paymentMethod: p.provider || "-",
      paymentReference: reference,
      status: String(p.status || "").toUpperCase(),
      invoiceNumber: inv?.invoiceNumber || null,
      invoiceDocumentType: inv?.documentType || null,
      eligibleForGstInvoice: String(p.status || "").toUpperCase() === "VERIFIED",
    };
  });

  const q = String(search || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((r) =>
      [r.id, r.businessName, r.businessEmail, r.paymentReference, r.planLabel, r.invoiceNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  const stFilter = String(status || "ALL").toUpperCase();
  if (stFilter !== "ALL") {
    rows = rows.filter((r) => r.status === stFilter);
  }

  const methodFilter = String(method || "ALL").toUpperCase();
  if (methodFilter !== "ALL") {
    rows = rows.filter((r) => String(r.paymentMethod).toUpperCase() === methodFilter);
  }

  rows.sort((a, b) => {
    if (sort === "date_asc") return String(a.paymentDate).localeCompare(String(b.paymentDate));
    if (sort === "amount_desc") return b.amount - a.amount;
    if (sort === "amount_asc") return a.amount - b.amount;
    return String(b.paymentDate).localeCompare(String(a.paymentDate));
  });

  const total = rows.length;
  const pSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const pNum = Math.max(1, Number(page) || 1);
  const paginated = rows.slice((pNum - 1) * pSize, pNum * pSize);

  return {
    summary: {
      totalVerifiedRevenue: summary.totalVerifiedRevenue,
      verifiedCount: summary.verifiedCount,
      simulatedAmount: summary.simulatedAmount,
      simulatedCount: summary.simulatedCount,
      pendingAmount: summary.pendingAmount,
      pendingCount: summary.pendingCount,
      failedAmount: summary.failedAmount,
      failedCount: summary.failedCount,
      refundedCount: summary.refundedCount,
      cancelledCount: summary.cancelledCount,
      totalTransactions: summary.totalTransactions,
      currency: summary.currency,
    },
    gstConfig: getPlatformGstConfig(),
    transactions: paginated,
    allFilteredTransactions: rows,
    total,
    page: pNum,
    pageSize: pSize,
    paymentMethods: Array.from(methodsSet).sort(),
  };
}

const Q_PAYMENT_AND_INVOICE = `
  query PaymentAndInvoice($paymentId: UUID!) {
    subscriptionPayment(id: $paymentId) {
      id
      businessId
      subscriptionId
      planCode
      billingCycle
      amount
      currency
      provider
      providerOrderId
      providerPaymentId
      status
      verifiedAt
      createdAt
      business {
        id
        name
        email
        phone
        addressLine1
        city
        state
        postalCode
        country
        taxIdentifier
      }
    }
    billingInvoices(where: { paymentId: { eq: $paymentId } }, limit: 1) {
      id
      paymentId
      businessId
      invoiceNumber
      documentType
      planCode
      subtotalAmount
      taxRate
      taxAmount
      totalAmount
      currency
      sellerLegalName
      sellerAddress
      sellerGstin
      buyerName
      buyerAddress
      buyerGstin
      issuedAt
      createdAt
    }
  }
`;

function formatAddress(biz) {
  if (!biz) return null;
  const parts = [biz.addressLine1, biz.city, biz.state, biz.postalCode, biz.country]
    .map((p) => (p ? String(p).trim() : ""))
    .filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

function buildInvoiceNumber(payment) {
  const datePart = String(payment.verifiedAt || payment.createdAt || new Date().toISOString())
    .slice(0, 10)
    .replace(/-/g, "");
  const suffix = String(payment.id).replace(/-/g, "").slice(0, 8).toUpperCase();
  return `VV-INV-${datePart}-${suffix}`;
}

function computeSubscriptionGstBreakdown({
  totalAmount,
  gstConfig,
  buyerState,
  buyerGstin,
}) {
  const totalPaise = toPaise(totalAmount);
  if (!gstConfig?.configured || gstConfig.gstRate === null || gstConfig.gstRate < 0) {
    return {
      subtotalAmount: round2(totalAmount),
      taxRate: null,
      taxAmount: null,
      cgstRate: null,
      cgstAmount: null,
      sgstRate: null,
      sgstAmount: null,
      igstRate: null,
      igstAmount: null,
      supplyType: null,
      placeOfSupply: buyerState || null,
      roundingAdjustment: 0,
    };
  }

  const taxRate = Number(gstConfig.gstRate);
  const extracted = extractInclusivePaise(totalPaise, taxRate, 0);
  const taxablePaise = extracted.taxablePaise;
  const taxPaise = extracted.gstPaise;

  const pos = determinePlaceOfSupply({
    transactionType: "DELIVERY",
    itemType: "SERVICE",
    supplierState: gstConfig.state || null,
    supplierGstin: gstConfig.gstin || null,
    billToState: buyerState || null,
    customerState: buyerState || null,
    deliveryState: buyerState || null,
    recipientGstin: buyerGstin || null,
  });

  const isInterState = pos.supplyType === "INTER_STATE";
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (isInterState) {
    igstPaise = taxPaise;
  } else {
    const split = splitCgstSgstPaise(taxPaise);
    cgstPaise = split.cgstPaise;
    sgstPaise = split.sgstPaise;
  }

  return {
    subtotalAmount: fromPaise(taxablePaise),
    taxRate,
    taxAmount: fromPaise(taxPaise),
    cgstRate: isInterState ? 0 : round2(taxRate / 2),
    cgstAmount: fromPaise(cgstPaise),
    sgstRate: isInterState ? 0 : round2(taxRate / 2),
    sgstAmount: fromPaise(sgstPaise),
    igstRate: isInterState ? taxRate : 0,
    igstAmount: fromPaise(igstPaise),
    supplyType: pos.supplyType || "INTRA_STATE",
    placeOfSupply: pos.placeOfSupplyState || buyerState || gstConfig.state || null,
    roundingAdjustment: round2(fromPaise(totalPaise) - (fromPaise(taxablePaise) + fromPaise(taxPaise))),
  };
}

export async function getOrCreateBillingInvoice(session, paymentId, { scopedBusinessId = null } = {}) {
  if (!isValidUuid(paymentId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid paymentId." };
  }

  const data = await executeAdminGraphql(Q_PAYMENT_AND_INVOICE, { paymentId });
  const payment = data?.subscriptionPayment;
  if (!payment) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Payment record not found." };
  }
  if (scopedBusinessId && payment.businessId !== scopedBusinessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Access denied for this invoice." };
  }

  const status = String(payment.status || "").toUpperCase();
  const isTestMode = isSimulatedPaymentProvider(payment.provider);
  const gstConfig = getPlatformGstConfig();
  const buyerAddress = formatAddress(payment.business);
  const buyerGstin = payment.business?.taxIdentifier || null;
  const buyerState = payment.business?.state || null;
  const reference = payment.providerPaymentId || payment.providerOrderId || "-";
  const currency = payment.currency || "INR";

  // Non-verified transactions never receive a paid GST invoice
  if (status !== "VERIFIED") {
    const totalAmt = Number(payment.amount || 0);
    return {
      ok: true,
      document: {
        isPaid: false,
        isTestMode,
        documentType: "STATUS_RECEIPT",
        documentTitle: isTestMode
          ? "TEST / SIMULATED — Payment Status Receipt"
          : "Payment Status Receipt (Unpaid / Non-Verified)",
        invoiceNumber: null,
        transactionId: payment.id,
        issuedAt: payment.createdAt,
        paymentDate: payment.verifiedAt || payment.createdAt,
        paymentStatus: status,
        paymentMethod: payment.provider || "-",
        paymentReference: reference,
        planCode: payment.planCode,
        planLabel: formatPlanName(payment.planCode),
        billingCycle: payment.billingCycle,
        subtotalAmount: totalAmt,
        discountAmount: 0,
        taxRate: null,
        taxAmount: null,
        cgstRate: null,
        cgstAmount: null,
        sgstRate: null,
        sgstAmount: null,
        igstRate: null,
        igstAmount: null,
        roundingAdjustment: 0,
        totalAmount: totalAmt,
        amountInWords: numberToIndianWords(totalAmt),
        currency,
        sellerLegalName: gstConfig.legalName,
        sellerAddress: gstConfig.legalAddress,
        sellerGstin: gstConfig.gstin,
        sellerState: gstConfig.state,
        sellerPhone: gstConfig.phone,
        sellerEmail: gstConfig.email,
        sellerLogoUrl: gstConfig.logoUrl,
        sacCode: gstConfig.sacCode,
        buyerName: payment.business?.name || "Unknown Business",
        buyerEmail: payment.business?.email || null,
        buyerPhone: payment.business?.phone || null,
        buyerAddress,
        buyerState,
        buyerGstin,
        placeOfSupply: buyerState,
        supplyType: null,
        gstConfigured: gstConfig.configured,
        configurationWarning:
          "This transaction is not verified as paid. A paid GST invoice can only be issued for VERIFIED payments.",
      },
    };
  }

  let existing = data?.billingInvoices?.[0] || null;
  const gstBreakup = computeSubscriptionGstBreakdown({
    totalAmount: existing ? Number(existing.totalAmount) : Number(payment.amount || 0),
    gstConfig,
    buyerState,
    buyerGstin,
  });

  if (!existing) {
    const totalAmount = Number(payment.amount || 0);
    const subtotalAmount = gstBreakup.subtotalAmount;
    const taxRate = gstBreakup.taxRate;
    const taxAmount = gstBreakup.taxAmount;

    const invoiceNumber = isTestMode
      ? `TEST-${buildInvoiceNumber(payment)}`
      : buildInvoiceNumber(payment);
    const documentType = gstConfig.configured ? "GST_INVOICE" : "PAYMENT_RECEIPT";
    const issuedAt = payment.verifiedAt || payment.createdAt || new Date().toISOString();

    const insertRes = await executeAdminGraphql(
      `mutation InsertBillingInvoice(
        $paymentId: UUID! $businessId: UUID! $invoiceNumber: String! $documentType: String!
        $planCode: String! $subtotalAmount: Float! $taxRate: Float $taxAmount: Float $totalAmount: Float!
        $currency: String! $sellerLegalName: String $sellerAddress: String $sellerGstin: String
        $buyerName: String! $buyerAddress: String $buyerGstin: String $issuedAt: Timestamp! $createdByUserId: UUID
      ) {
        billingInvoice_insert(data: {
          paymentId: $paymentId businessId: $businessId invoiceNumber: $invoiceNumber documentType: $documentType
          planCode: $planCode subtotalAmount: $subtotalAmount taxRate: $taxRate taxAmount: $taxAmount totalAmount: $totalAmount
          currency: $currency sellerLegalName: $sellerLegalName sellerAddress: $sellerAddress sellerGstin: $sellerGstin
          buyerName: $buyerName buyerAddress: $buyerAddress buyerGstin: $buyerGstin issuedAt: $issuedAt createdByUserId: $createdByUserId
        })
      }`,
      {
        paymentId: payment.id,
        businessId: payment.businessId,
        invoiceNumber,
        documentType,
        planCode: payment.planCode,
        subtotalAmount,
        taxRate,
        taxAmount,
        totalAmount,
        currency: payment.currency || "INR",
        sellerLegalName: gstConfig.legalName,
        sellerAddress: gstConfig.legalAddress,
        sellerGstin: gstConfig.gstin,
        buyerName: payment.business?.name || "Unknown Business",
        buyerAddress,
        buyerGstin,
        issuedAt,
        createdByUserId: session?.user?.id || null,
      }
    );

    if (insertRes?.billingInvoice_insert?.id) {
      await recordPlatformAudit({
        actorUserId: session.user.id,
        action: "BILLING_INVOICE_GENERATED",
        targetType: "BILLING_INVOICE",
        targetId: insertRes.billingInvoice_insert.id,
        businessName: payment.business?.name || null,
        summary: `Generated ${documentType} ${invoiceNumber} for verified payment ${payment.id}`,
      });
    }

    const reloaded = await executeAdminGraphql(Q_PAYMENT_AND_INVOICE, { paymentId });
    existing = reloaded?.billingInvoices?.[0] || {
      paymentId: payment.id,
      businessId: payment.businessId,
      invoiceNumber,
      documentType,
      planCode: payment.planCode,
      subtotalAmount,
      taxRate,
      taxAmount,
      totalAmount,
      currency: payment.currency || "INR",
      sellerLegalName: gstConfig.legalName,
      sellerAddress: gstConfig.legalAddress,
      sellerGstin: gstConfig.gstin,
      buyerName: payment.business?.name || "Unknown Business",
      buyerAddress,
      buyerGstin,
      issuedAt,
    };
  }

  const configurationWarning = !gstConfig.configured
    ? `Platform seller/GST settings are not configured (${gstConfig.missingFields.join(", ")}). Showing verified payment receipt without fabricated GSTIN or tax breakdown.`
    : null;

  const totalNum = Number(existing.totalAmount);
  return {
    ok: true,
    document: {
      isPaid: true,
      isTestMode,
      documentType: existing.documentType,
      documentTitle:
        existing.documentType === "GST_INVOICE" && gstConfig.configured
          ? isTestMode
            ? "TEST / SIMULATED — Tax Invoice (GST)"
            : "Tax Invoice (GST)"
          : isTestMode
          ? "TEST / SIMULATED — Payment Receipt"
          : "Verified Payment Receipt",
      invoiceNumber: existing.invoiceNumber,
      transactionId: payment.id,
      subscriptionId: payment.subscriptionId,
      issuedAt: existing.issuedAt,
      paymentDate: payment.verifiedAt || payment.createdAt,
      paymentStatus: status,
      paymentMethod: payment.provider || "-",
      paymentReference: reference,
      planCode: existing.planCode,
      planLabel: formatPlanName(existing.planCode),
      billingCycle: payment.billingCycle,
      subtotalAmount: Number(existing.subtotalAmount),
      discountAmount: 0,
      taxRate: existing.taxRate !== null && existing.taxRate !== undefined ? Number(existing.taxRate) : null,
      taxAmount: existing.taxAmount !== null && existing.taxAmount !== undefined ? Number(existing.taxAmount) : null,
      cgstRate: gstBreakup.cgstRate,
      cgstAmount: gstBreakup.cgstAmount,
      sgstRate: gstBreakup.sgstRate,
      sgstAmount: gstBreakup.sgstAmount,
      igstRate: gstBreakup.igstRate,
      igstAmount: gstBreakup.igstAmount,
      roundingAdjustment: gstBreakup.roundingAdjustment || 0,
      totalAmount: totalNum,
      amountInWords: numberToIndianWords(totalNum),
      currency: existing.currency || "INR",
      sellerLegalName: existing.sellerLegalName || gstConfig.legalName,
      sellerAddress: existing.sellerAddress || gstConfig.legalAddress,
      sellerGstin: existing.sellerGstin || gstConfig.gstin,
      sellerState: gstConfig.state,
      sellerPhone: gstConfig.phone,
      sellerEmail: gstConfig.email,
      sellerLogoUrl: gstConfig.logoUrl,
      sacCode: gstConfig.sacCode,
      buyerName: existing.buyerName,
      buyerEmail: payment.business?.email || null,
      buyerPhone: payment.business?.phone || null,
      buyerAddress: existing.buyerAddress || buyerAddress,
      buyerState,
      buyerGstin: existing.buyerGstin || buyerGstin,
      placeOfSupply: gstBreakup.placeOfSupply,
      supplyType: gstBreakup.supplyType,
      gstConfigured: gstConfig.configured,
      configurationWarning,
    },
  };
}

export function buildInvoicePdfBuffer(doc) {
  const lines = [
    { text: doc.documentTitle || "Billing Document", bold: true, size: 15, yOffset: 18 },
    {
      text: doc.isTestMode
        ? "TEST / SIMULATED TRANSACTION — NOT A REAL TAX INVOICE"
        : doc.isPaid
        ? "Status: PAID / VERIFIED"
        : `Status: ${doc.paymentStatus} (NOT PAID)`,
      bold: true,
      size: 10,
      yOffset: 16,
    },
    { divider: true },
    { text: `Invoice / Document No: ${doc.invoiceNumber || "N/A (Unpaid)"}`, bold: true, size: 10 },
    { text: `Transaction ID: ${doc.transactionId}`, size: 9 },
    { text: `Issue Date: ${String(doc.issuedAt || doc.paymentDate || "").slice(0, 10)}`, size: 9 },
    { text: `Payment Method: ${doc.paymentMethod}   |   Reference: ${doc.paymentReference}`, size: 9 },
    { divider: true },
    { text: "Seller / Platform Details:", bold: true, size: 10 },
    { text: doc.sellerLegalName ? `Legal Name: ${doc.sellerLegalName}` : "Legal Name: Not configured", size: 9 },
    { text: doc.sellerAddress ? `Address: ${doc.sellerAddress}` : "Address: Not configured", size: 9 },
    { text: `GSTIN: ${doc.sellerGstin || "Not configured"}   |   State: ${doc.sellerState || "Not configured"}`, size: 9 },
    { divider: true },
    { text: "Billed To (Tenant Business):", bold: true, size: 10 },
    { text: `Business: ${doc.buyerName}`, size: 9 },
    { text: `Billing Address: ${doc.buyerAddress || "Not provided"}`, size: 9 },
    { text: `Buyer GSTIN: ${doc.buyerGstin || "Not provided"}   |   Place of Supply: ${doc.placeOfSupply || "Not provided"}`, size: 9 },
    { divider: true },
    { text: "Line Item & Tax Summary:", bold: true, size: 10 },
    { text: `Service: ${doc.planLabel} (${doc.billingCycle || "SUBSCRIPTION"})   |   Qty: 1`, size: 10 },
    { text: `Taxable / Subtotal Amount: ${doc.currency} ${Number(doc.subtotalAmount).toFixed(2)}`, size: 10 },
    ...(doc.taxRate !== null && doc.taxAmount !== null
      ? doc.supplyType === "INTER_STATE"
        ? [{ text: `IGST (${doc.igstRate}%): ${doc.currency} ${Number(doc.igstAmount || 0).toFixed(2)}`, size: 10 }]
        : [
            { text: `CGST (${doc.cgstRate}%): ${doc.currency} ${Number(doc.cgstAmount || 0).toFixed(2)}`, size: 10 },
            { text: `SGST (${doc.sgstRate}%): ${doc.currency} ${Number(doc.sgstAmount || 0).toFixed(2)}`, size: 10 },
          ]
      : [{ text: "GST: Not configured / Not applied", size: 10 }]),
    { text: `Grand Total: ${doc.currency} ${Number(doc.totalAmount).toFixed(2)}`, bold: true, size: 12, yOffset: 18 },
    { text: `Amount in Words: ${doc.amountInWords || ""}`, size: 9 },
  ];

  if (doc.configurationWarning) {
    lines.push({ divider: true });
    lines.push({ text: "Configuration Notice:", bold: true, size: 9 });
    lines.push({ text: doc.configurationWarning.slice(0, 95), size: 8 });
    if (doc.configurationWarning.length > 95) {
      lines.push({ text: doc.configurationWarning.slice(95, 190), size: 8 });
    }
  }

  return buildSimplePdfBuffer(lines);
}
