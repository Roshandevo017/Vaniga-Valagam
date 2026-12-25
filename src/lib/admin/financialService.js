import { validCalendarDate, validateBooleans } from "@/lib/admin/inputValidation";
import { isMockPaymentsEnabled } from "@/lib/payments/config";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { recordPlatformAudit } from "@/lib/admin/service";
import {
  calculateBillingSummary,
  getPlatformGstConfig,
  isSimulatedPaymentProvider,
} from "@/lib/admin/billing";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { formatPlanName } from "@/lib/subscription/formatPlanName";
import { isValidUuid } from "@/lib/branch/service";
import { getSafePaymentConfigSummary } from "@/lib/payments";

const Q_FINANCIAL_BASE = `
  query GetFinancialBaseData {
    subscriptionPayments {
      id
      businessId
      subscriptionId
      actorUserId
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
      business { id name email city state taxIdentifier }
    }
    businessSubscriptions {
      id
      businessId
      planCode
      billingCycle
      status
      startsAt
      endsAt
      trialEndsAt
      cancelledAt
      createdAt
      business { id name }
    }
    billingInvoices {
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
      buyerName
      buyerGstin
      issuedAt
    }
    subscriptionRefunds {
      id
      paymentId
      businessId
      requestedByUserId
      approvedByUserId
      refundAmount
      currency
      reason
      status
      gatewayProvider
      gatewayRefundId
      gatewayResponseNote
      processedAt
      createdAt
      updatedAt
      business { id name email }
      payment { id amount provider providerPaymentId providerOrderId planCode status currency }
      requestedBy { id fullName email }
      approvedBy { id fullName email }
    }
  }
`;

function filterByDate(rows, dateGetter, fromDate, toDate) {
  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00.000Z`).getTime() : null;
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999Z`).getTime() : null;
  return (rows || []).filter((row) => {
    const val = dateGetter(row);
    if (!val) return fromMs === null && toMs === null;
    const ms = new Date(val).getTime();
    if (Number.isNaN(ms)) return false;
    if (fromMs !== null && ms < fromMs) return false;
    if (toMs !== null && ms > toMs) return false;
    return true;
  });
}

function getBucketKey(iso, granularity) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown";
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (granularity === "yearly") return String(y);
  if (granularity === "quarterly") return `${y}-Q${Math.floor(m / 3) + 1}`;
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}

const FINANCIAL_LIST_LIMIT = 5000;
const FINANCIAL_IN_BATCH_SIZE = 500;

function chunkFinancialIds(ids, size = FINANCIAL_IN_BATCH_SIZE) {
  const chunks = [];
  for (let i = 0; i < ids.length; i += size) {
    chunks.push(ids.slice(i, i + size));
  }
  return chunks;
}

function buildEffectiveDateConditions(dateField, fallbackField, fromIso, toIso) {
  const clauses = [];
  if (fromIso) {
    clauses.push(
      `{ _or: [{ ${dateField}: { ge: $fromTs } }, { _and: [{ ${dateField}: { isNull: true } }, { ${fallbackField}: { ge: $fromTs } }] }] }`
    );
  }
  if (toIso) {
    clauses.push(
      `{ _or: [{ ${dateField}: { le: $toTs } }, { _and: [{ ${dateField}: { isNull: true } }, { ${fallbackField}: { le: $toTs } }] }] }`
    );
  }
  return clauses;
}

function buildRevenueAnalyticsQuery({ hasFrom, hasTo }) {
  const varDefs = [];
  if (hasFrom) varDefs.push("$fromTs: Timestamp!");
  if (hasTo) varDefs.push("$toTs: Timestamp!");
  const sig = varDefs.length > 0 ? `(${varDefs.join(", ")})` : "";

  const paymentConds = buildEffectiveDateConditions("verifiedAt", "createdAt", hasFrom, hasTo);
  const paymentWhere =
    paymentConds.length > 0 ? `where: { _and: [${paymentConds.join(", ")}] }, ` : "";

  const refundConds = [
    '{ status: { eq: "PROCESSED" } }',
    ...buildEffectiveDateConditions("processedAt", "createdAt", hasFrom, hasTo),
  ];
  const refundWhere = `where: { _and: [${refundConds.join(", ")}] }, `;

  return `query GetRevenueAnalyticsData${sig} {
    subscriptionPayments(${paymentWhere}limit: ${FINANCIAL_LIST_LIMIT}) {
      id
      planCode
      amount
      currency
      provider
      providerPaymentId
      status
      verifiedAt
      createdAt
    }
    businessSubscriptions(limit: ${FINANCIAL_LIST_LIMIT}) {
      status
    }
    subscriptionRefunds(${refundWhere}limit: ${FINANCIAL_LIST_LIMIT}) {
      status
      gatewayProvider
      refundAmount
      processedAt
      createdAt
    }
  }`;
}

function buildPaymentTransactionsQuery({ hasFrom, hasTo }) {
  const varDefs = [];
  if (hasFrom) varDefs.push("$fromTs: Timestamp!");
  if (hasTo) varDefs.push("$toTs: Timestamp!");
  const sig = varDefs.length > 0 ? `(${varDefs.join(", ")})` : "";

  const paymentConds = buildEffectiveDateConditions("verifiedAt", "createdAt", hasFrom, hasTo);
  const paymentWhere =
    paymentConds.length > 0 ? `where: { _and: [${paymentConds.join(", ")}] }, ` : "";

  return `query GetPaymentTransactionsData${sig} {
    subscriptionPayments(${paymentWhere}orderBy: [{ createdAt: DESC }], limit: ${FINANCIAL_LIST_LIMIT}) {
      id
      businessId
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
      business { id name email }
    }
  }`;
}

const Q_FINANCIAL_TX_DETAILS_BY_PAYMENT_IDS = `
  query GetPaymentTransactionDetails($paymentIds: [UUID!]!) {
    billingInvoices(where: { paymentId: { in: $paymentIds } }, limit: ${FINANCIAL_IN_BATCH_SIZE}) {
      paymentId
      invoiceNumber
      taxAmount
    }
    subscriptionRefunds(where: { paymentId: { in: $paymentIds } }, limit: ${FINANCIAL_IN_BATCH_SIZE}) {
      id
      paymentId
      businessId
      requestedByUserId
      approvedByUserId
      refundAmount
      currency
      reason
      status
      gatewayProvider
      gatewayRefundId
      gatewayResponseNote
      processedAt
      createdAt
      updatedAt
      business { id name email }
      payment { id amount provider providerPaymentId providerOrderId planCode status currency }
      requestedBy { id fullName email }
      approvedBy { id fullName email }
    }
  }
`;

// ---------------------------------------------------------------------------
// 1. Revenue Analytics
// ---------------------------------------------------------------------------

export async function getRevenueAnalytics({
  fromDate = "",
  toDate = "",
  granularity = "monthly",
} = {}) {
  const fromIso = fromDate ? `${fromDate}T00:00:00.000Z` : null;
  const toIso = toDate ? `${toDate}T23:59:59.999Z` : null;
  const vars = {};
  if (fromIso) vars.fromTs = fromIso;
  if (toIso) vars.toTs = toIso;

  const data = await executeAdminGraphql(
    buildRevenueAnalyticsQuery({ hasFrom: Boolean(fromIso), hasTo: Boolean(toIso) }),
    vars
  );
  const payments = data?.subscriptionPayments || [];
  const subscriptions = data?.businessSubscriptions || [];
  const refunds = data?.subscriptionRefunds || [];

  const summary = calculateBillingSummary(payments, { fromDate, toDate });
  const deduped = summary.deduplicatedPayments;
  const gran = ["monthly", "quarterly", "yearly"].includes(granularity) ? granularity : "monthly";

  const trendMap = new Map();
  const planMap = new Map();

  for (const p of deduped) {
    const status = String(p.status || "").toUpperCase();
    const isRealVerified = status === "VERIFIED" && !isSimulatedPaymentProvider(p.provider);
    const amount = Number(p.amount || 0);
    const dt = p.verifiedAt || p.createdAt;
    const bucket = getBucketKey(dt, gran);

    if (!trendMap.has(bucket)) {
      trendMap.set(bucket, { period: bucket, collectedRevenue: 0, pendingAmount: 0, failedAmount: 0, transactions: 0 });
    }
    const tb = trendMap.get(bucket);
    tb.transactions += 1;
    if (isRealVerified) tb.collectedRevenue = Number((tb.collectedRevenue + amount).toFixed(2));
    else if (status === "PENDING") tb.pendingAmount = Number((tb.pendingAmount + amount).toFixed(2));
    else if (status === "FAILED") tb.failedAmount = Number((tb.failedAmount + amount).toFixed(2));

    const planKey = String(p.planCode || "UNKNOWN").toUpperCase();
    if (!planMap.has(planKey)) {
      planMap.set(planKey, {
        planCode: planKey,
        planName: formatPlanName(planKey),
        revenue: 0,
        verifiedCount: 0,
        pendingAmount: 0,
        failedCount: 0,
      });
    }
    const pb = planMap.get(planKey);
    if (isRealVerified) {
      pb.revenue = Number((pb.revenue + amount).toFixed(2));
      pb.verifiedCount += 1;
    } else if (status === "PENDING") {
      pb.pendingAmount = Number((pb.pendingAmount + amount).toFixed(2));
    } else if (status === "FAILED") {
      pb.failedCount += 1;
    }
  }

  const activeSubscriptions = subscriptions.filter(
    (s) => String(s.status || "").toUpperCase() === "ACTIVE"
  ).length;
  const trialSubscriptions = subscriptions.filter(
    (s) => String(s.status || "").toUpperCase() === "TRIAL"
  ).length;

  const processedRefunds = filterByDate(
    refunds.filter((r) => String(r.status || "").toUpperCase() === "PROCESSED" && !isSimulatedPaymentProvider(r.gatewayProvider)),
    (r) => r.processedAt || r.createdAt,
    fromDate,
    toDate
  );
  const refundedTotal = Number(
    processedRefunds.reduce((acc, r) => acc + Number(r.refundAmount || 0), 0).toFixed(2)
  );

  return {
    summary: {
      totalSaasRevenue: summary.totalVerifiedRevenue,
      collectedRevenue: Number(Math.max(0, summary.totalVerifiedRevenue - refundedTotal).toFixed(2)),
      pendingPayments: summary.pendingAmount,
      pendingCount: summary.pendingCount,
      failedPaymentsAmount: summary.failedAmount,
      failedCount: summary.failedCount,
      simulatedAmount: summary.simulatedAmount,
      simulatedCount: summary.simulatedCount,
      refundedTotal,
      activeSubscriptions,
      trialSubscriptions,
      currency: summary.currency,
      totalTransactions: summary.totalTransactions,
    },
    granularity: gran,
    trends: Array.from(trendMap.values()).sort((a, b) => a.period.localeCompare(b.period)),
    revenueByPlan: Array.from(planMap.values()).sort((a, b) => b.revenue - a.revenue),
  };
}

// ---------------------------------------------------------------------------
// 2. Payment Transactions
// ---------------------------------------------------------------------------

export async function listPaymentTransactions({
  search = "",
  status = "ALL",
  method = "ALL",
  fromDate = "",
  toDate = "",
  page = 1,
  pageSize = 20,
} = {}) {
  const fromIso = fromDate ? `${fromDate}T00:00:00.000Z` : null;
  const toIso = toDate ? `${toDate}T23:59:59.999Z` : null;
  const vars = {};
  if (fromIso) vars.fromTs = fromIso;
  if (toIso) vars.toTs = toIso;

  const data = await executeAdminGraphql(
    buildPaymentTransactionsQuery({ hasFrom: Boolean(fromIso), hasTo: Boolean(toIso) }),
    vars
  );
  const payments = data?.subscriptionPayments || [];
  const summary = calculateBillingSummary(payments, { fromDate, toDate });
  const methods = new Set();

  let rows = summary.deduplicatedPayments.map((p) => {
    const provider = String(p.provider || "UNKNOWN").toUpperCase();
    methods.add(provider);

    return {
      id: p.id,
      transactionId: p.providerPaymentId || p.providerOrderId || p.id,
      providerOrderId: p.providerOrderId || null,
      providerPaymentId: p.providerPaymentId || null,
      businessId: p.businessId,
      businessName: p.business?.name || "Unknown Business",
      businessEmail: p.business?.email || "-",
      planCode: p.planCode,
      planLabel: formatPlanName(p.planCode),
      billingCycle: p.billingCycle,
      amount: Number(p.amount || 0),
      currency: p.currency || summary.currency,
      paymentMethod: provider,
      isSimulated: isSimulatedPaymentProvider(provider),
      status: String(p.status || "").toUpperCase(),
      date: p.verifiedAt || p.createdAt,
      createdAt: p.createdAt,
      verifiedAt: p.verifiedAt,
      invoiceNumber: null,
      invoiceTaxAmount: null,
      refundedAmount: 0,
      refundHistory: [],
    };
  });

  if (status && status !== "ALL") {
    const st = String(status).toUpperCase();
    if (st === "SUCCESSFUL" || st === "VERIFIED") {
      rows = rows.filter((r) => r.status === "VERIFIED");
    } else {
      rows = rows.filter((r) => r.status === st);
    }
  }
  if (method && method !== "ALL") {
    rows = rows.filter((r) => r.paymentMethod === String(method).toUpperCase());
  }

  // If searching, load invoice numbers only for matching paymentIds so search-by-invoiceNumber still works.
  const trimmedSearch = search.trim();
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const start = (safePage - 1) * safeSize;

  let invByPayment = new Map();
  let refundsByPayment = new Map();

  const attachDetailsForPaymentIds = async (paymentIds) => {
    const uniqueIds = Array.from(new Set(paymentIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;
    const chunks = chunkFinancialIds(uniqueIds);
    const results = await Promise.all(
      chunks.map((ids) =>
        executeAdminGraphql(Q_FINANCIAL_TX_DETAILS_BY_PAYMENT_IDS, { paymentIds: ids })
      )
    );
    for (const res of results) {
      for (const inv of res?.billingInvoices || []) {
        invByPayment.set(inv.paymentId, inv);
      }
      for (const r of res?.subscriptionRefunds || []) {
        if (!refundsByPayment.has(r.paymentId)) refundsByPayment.set(r.paymentId, []);
        refundsByPayment.get(r.paymentId).push(r);
      }
    }
  };

  if (trimmedSearch) {
    await attachDetailsForPaymentIds(rows.map((r) => r.id));
    const q = trimmedSearch.toLowerCase();
    rows = rows.filter((r) => {
      const inv = invByPayment.get(r.id) || null;
      return [r.id, r.transactionId, r.businessName, r.businessEmail, inv?.invoiceNumber, r.planLabel]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }

  rows.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const pageRows = rows.slice(start, start + safeSize);

  if (!trimmedSearch) {
    await attachDetailsForPaymentIds(pageRows.map((r) => r.id));
  }

  const enrichedPageRows = pageRows.map((r) => {
    const inv = invByPayment.get(r.id) || null;
    const pRefunds = refundsByPayment.get(r.id) || [];
    const refundedAmount = pRefunds
      .filter((rf) => String(rf.status || "").toUpperCase() === "PROCESSED")
      .reduce((acc, rf) => acc + Number(rf.refundAmount || 0), 0);
    return {
      ...r,
      invoiceNumber: inv?.invoiceNumber || null,
      invoiceTaxAmount: inv?.taxAmount ?? null,
      refundedAmount: Number(refundedAmount.toFixed(2)),
      refundHistory: pRefunds,
    };
  });

  return {
    transactions: enrichedPageRows,
    total: rows.length,
    page: safePage,
    pageSize: safeSize,
    methods: Array.from(methods).sort(),
    summary: {
      totalVerifiedRevenue: summary.totalVerifiedRevenue,
      verifiedCount: summary.verifiedCount,
      pendingCount: summary.pendingCount,
      failedCount: summary.failedCount,
      refundedCount: summary.refundedCount,
      simulatedCount: summary.simulatedCount,
      currency: summary.currency,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Payment Gateway Management (Never expose secrets!)
// ---------------------------------------------------------------------------

function getDetectedGatewayCatalog() {
  const safeCfg = getSafePaymentConfigSummary();
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);

  return [
    {
      id: "RAZORPAY_TEST",
      name: "Razorpay (Test Mode)",
      mode: "TEST",
      envConfigured: safeCfg.razorpayTest.configured,
      requiredEnvKeys: safeCfg.razorpayTest.requiredEnvKeys,
      supportsRefunds: safeCfg.razorpayTest.configured,
      description:
        "Razorpay sandbox for SaaS subscription billing (UPI, cards, netbanking). Uses separate test keys and never charges real money.",
    },
    {
      id: "RAZORPAY_LIVE",
      name: "Razorpay (Live Mode)",
      mode: "LIVE",
      envConfigured: safeCfg.razorpayLive.readyForLive,
      requiredEnvKeys: safeCfg.razorpayLive.requiredEnvKeys,
      supportsRefunds: safeCfg.razorpayLive.readyForLive,
      description:
        "Production Razorpay gateway for SaaS subscription billing. Blocked unless NODE_ENV=production, ALLOW_RAZORPAY_LIVE=true, and live keys + webhook secret are set.",
    },
    {
      id: "STRIPE",
      name: "Stripe",
      mode: process.env.STRIPE_SECRET_KEY?.startsWith("sk_live_") ? "LIVE" : "TEST",
      envConfigured: stripeConfigured,
      requiredEnvKeys: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
      supportsRefunds: stripeConfigured,
      description: "International card billing and recurring subscriptions via server-side env keys.",
    },
    {
      id: "MOCK_SANDBOX",
      name: "Development Mock Sandbox",
      mode: "SANDBOX",
      envConfigured: safeCfg.mockEnabled,
      requiredEnvKeys: ["ENABLE_MOCK_PAYMENTS"],
      supportsRefunds: safeCfg.mockEnabled,
      description: "Development-only simulated gateway. Disabled in LIVE mode and never counted as real SaaS revenue.",
    },
  ];
}

export async function listPaymentGateways() {
  const cfg = await getPlatformConfigRecord("PAYMENT_GATEWAYS", { overrides: {} });
  const overrides = cfg.value?.overrides || {};
  const catalog = getDetectedGatewayCatalog();

  const gateways = catalog.map((gw) => {
    const ov = overrides[gw.id] || {};
    const isActive = typeof ov.isActive === "boolean" ? ov.isActive : gw.envConfigured;
    return {
      ...gw,
      isActive,
      displayLabel: ov.displayLabel || gw.name,
      webhookNote: ov.webhookNote || "",
      connectionStatus: gw.envConfigured
        ? isActive
          ? "CONNECTED"
          : "DISABLED_BY_ADMIN"
        : "KEYS_NOT_CONFIGURED",
      updatedAt: ov.updatedAt || cfg.updatedAt,
    };
  });

  return {
    gateways,
    version: cfg.version || 0,
    updatedAt: cfg.updatedAt,
    securityNotice: "API secret keys are read exclusively from server environment variables and are never stored in the database or exposed to the browser.",
  };
}

export async function updatePaymentGateway(session, body) {
  const invalid = validateBooleans(body, ["isActive"]);
  if (invalid) return invalid;
  const gatewayId = String(body?.gatewayId || "").trim().toUpperCase();
  const catalog = getDetectedGatewayCatalog();
  const match = catalog.find((g) => g.id === gatewayId);
  if (!match) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Unsupported payment gateway." };
  }

  // Reject any attempt to pass secret keys through API payload
  const forbiddenKeys = ["secret", "apiKey", "keySecret", "webhookSecret", "privateKey", "token"];
  for (const k of Object.keys(body || {})) {
    if (forbiddenKeys.some((fk) => k.toLowerCase().includes(fk.toLowerCase()))) {
      return {
        ok: false,
        status: 422,
        code: "SECRETS_FORBIDDEN",
        message: "Secret keys must be configured in server environment variables, never submitted in API payloads.",
      };
    }
  }

  const nextActive = typeof body?.isActive === "boolean" ? body.isActive : true;
  if (nextActive && !match.envConfigured) {
    return {
      ok: false,
      status: 422,
      code: "GATEWAY_NOT_CONFIGURED",
      message: `${match.name} cannot be activated because required server environment keys (${match.requiredEnvKeys.join(", ")}) are missing.`,
    };
  }

  const current = await getPlatformConfigRecord("PAYMENT_GATEWAYS", { overrides: {} });
  const overrides = { ...(current.value?.overrides || {}) };
  overrides[gatewayId] = {
    isActive: nextActive,
    displayLabel: body?.displayLabel ? String(body.displayLabel).trim().slice(0, 80) : match.name,
    webhookNote: body?.webhookNote ? String(body.webhookNote).trim().slice(0, 200) : "",
    updatedAt: new Date().toISOString(),
  };

  await upsertPlatformConfigRecord({
    configKey: "PAYMENT_GATEWAYS",
    category: "FINANCE",
    value: { overrides },
    updatedByUserId: session.user.id,
  });

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: nextActive ? "PAYMENT_GATEWAY_ENABLED" : "PAYMENT_GATEWAY_DISABLED",
    targetType: "PAYMENT_GATEWAY",
    summary: `${nextActive ? "Enabled" : "Disabled"} payment gateway ${match.name}`,
    metadata: { gatewayId, isActive: nextActive },
  });

  return { ok: true, ...(await listPaymentGateways()) };
}

// ---------------------------------------------------------------------------
// 4. Refund Management
// ---------------------------------------------------------------------------

export async function listRefundManagement({ search = "", status = "ALL" } = {}) {
  const data = await executeAdminGraphql(Q_FINANCIAL_BASE, {});
  const refunds = data?.subscriptionRefunds || [];
  const payments = data?.subscriptionPayments || [];

  const eligiblePayments = payments
    .filter((p) => String(p.status || "").toUpperCase() === "VERIFIED")
    .map((p) => ({
      id: p.id,
      businessId: p.businessId,
      businessName: p.business?.name || "Unknown",
      amount: Number(p.amount || 0),
      currency: p.currency || "INR",
      provider: p.provider,
      isSimulated: isSimulatedPaymentProvider(p.provider),
      planCode: p.planCode,
      createdAt: p.verifiedAt || p.createdAt,
    }));

  let rows = [...refunds].sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  const counts = {
    total: rows.length,
    pending: rows.filter((r) => r.status === "PENDING").length,
    approved: rows.filter((r) => r.status === "APPROVED").length,
    processed: rows.filter((r) => r.status === "PROCESSED").length,
    rejected: rows.filter((r) => r.status === "REJECTED").length,
    failed: rows.filter((r) => r.status === "FAILED").length,
  };

  if (status && status !== "ALL") {
    rows = rows.filter((r) => String(r.status || "").toUpperCase() === String(status).toUpperCase());
  }
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    rows = rows.filter((r) =>
      [r.id, r.business?.name, r.reason, r.gatewayRefundId, r.paymentId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  return { refunds: rows, counts, eligiblePayments };
}

export async function createRefundRequest(session, body) {
  const paymentId = String(body?.paymentId || "").trim();
  const refundAmount = Number(body?.refundAmount || 0);
  const reason = String(body?.reason || "").trim().slice(0, 500);

  if (!isValidUuid(paymentId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid paymentId is required." };
  }
  if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Refund amount must be greater than zero." };
  }
  if (!reason) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Refund reason is required." };
  }

  const pData = await executeAdminGraphql(
    `query GetPaymentForRefund($id: UUID!) {
      subscriptionPayment(id: $id) { id businessId amount currency provider status }
      subscriptionRefunds(where: { paymentId: { eq: $id } }) { id refundAmount status }
    }`,
    { id: paymentId }
  );
  const payment = pData?.subscriptionPayment;
  if (!payment) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Payment record not found." };
  }
  if (String(payment.status || "").toUpperCase() !== "VERIFIED") {
    return {
      ok: false,
      status: 422,
      code: "PAYMENT_NOT_ELIGIBLE",
      message: "Only verified payments are eligible for refund requests.",
    };
  }

  const existingRefunded = (pData?.subscriptionRefunds || [])
    .filter((r) => ["PENDING", "APPROVED", "PROCESSED"].includes(String(r.status || "").toUpperCase()))
    .reduce((acc, r) => acc + Number(r.refundAmount || 0), 0);

  if (existingRefunded + refundAmount > Number(payment.amount || 0) + 0.001) {
    return {
      ok: false,
      status: 422,
      code: "REFUND_EXCEEDS_PAYMENT",
      message: `Requested amount exceeds remaining refundable balance (${(Number(payment.amount || 0) - existingRefunded).toFixed(2)}).`,
    };
  }

  await executeAdminGraphql(
    `mutation InsertSubscriptionRefund(
      $paymentId: UUID!
      $businessId: UUID!
      $requestedByUserId: UUID
      $refundAmount: Float!
      $currency: String!
      $reason: String!
      $status: String!
      $gatewayProvider: String
    ) {
      subscriptionRefund_insert(
        data: {
          paymentId: $paymentId
          businessId: $businessId
          requestedByUserId: $requestedByUserId
          refundAmount: $refundAmount
          currency: $currency
          reason: $reason
          status: $status
          gatewayProvider: $gatewayProvider
        }
      )
    }`,
    {
      paymentId,
      businessId: payment.businessId,
      requestedByUserId: session.user.id,
      refundAmount: Number(refundAmount.toFixed(2)),
      currency: payment.currency || "INR",
      reason,
      status: "PENDING",
      gatewayProvider: payment.provider || null,
    }
  );

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "REFUND_REQUEST_CREATED",
    targetType: "REFUND",
    targetId: paymentId,
    reason,
    summary: `Created refund request of ${payment.currency || "INR"} ${refundAmount.toFixed(2)}`,
  });

  return { ok: true, ...(await listRefundManagement()) };
}

export async function reviewRefundRequest(session, refundId, body) {
  if (!isValidUuid(refundId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid refundId." };
  }
  const decision = String(body?.decision || "").trim().toUpperCase();
  const note = body?.note ? String(body.note).trim().slice(0, 500) : "";

  if (!["APPROVE", "REJECT", "PROCESS"].includes(decision)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Decision must be APPROVE, REJECT, or PROCESS.",
    };
  }

  const data = await executeAdminGraphql(
    `query GetRefundById($id: UUID!) {
      subscriptionRefund(id: $id) {
        id paymentId businessId refundAmount currency status gatewayProvider payment { provider status }
      }
    }`,
    { id: refundId }
  );
  const refund = data?.subscriptionRefund;
  if (!refund) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Refund request not found." };
  }

  const expectedStatus = decision === "PROCESS" ? "APPROVED" : "PENDING";
  if (refund.status !== expectedStatus) {
    return { ok: false, status: 409, code: "INVALID_REFUND_STATUS", message: "Refund status changed. Refresh and retry." };
  }

  if (decision === "REJECT") {
    if (!note) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "A reason is required to reject a refund." };
    }
    const result = await executeAdminGraphql(
      `mutation RejectRefund($id: UUID!, $approvedByUserId: UUID, $note: String, $updatedAt: Timestamp!) {
        subscriptionRefund_updateMany(
          where: { id: { eq: $id }, status: { eq: "PENDING" } }
          data: { status: "REJECTED", approvedByUserId: $approvedByUserId, gatewayResponseNote: $note, updatedAt: $updatedAt }
        )
      }`,
      { id: refundId, approvedByUserId: session.user.id, note, updatedAt: new Date().toISOString() }
    );
    if (result.subscriptionRefund_updateMany !== 1) {
      return { ok: false, status: 409, code: "INVALID_REFUND_STATUS", message: "Refund is no longer pending." };
    }
    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "REFUND_REJECTED",
      targetType: "REFUND",
      targetId: refundId,
      reason: note,
      summary: `Rejected refund request ${refundId.slice(0, 8)}`,
    });
    return { ok: true, ...(await listRefundManagement()) };
  }

  if (decision === "APPROVE") {
    const result = await executeAdminGraphql(
      `mutation ApproveRefund($id: UUID!, $approvedByUserId: UUID, $note: String, $updatedAt: Timestamp!) {
        subscriptionRefund_updateMany(
          where: { id: { eq: $id }, status: { eq: "PENDING" } }
          data: { status: "APPROVED", approvedByUserId: $approvedByUserId, gatewayResponseNote: $note, updatedAt: $updatedAt }
        )
      }`,
      {
        id: refundId,
        approvedByUserId: session.user.id,
        note: note || "Approved by Super Admin — awaiting processing.",
        updatedAt: new Date().toISOString(),
      }
    );
    if (result.subscriptionRefund_updateMany !== 1) {
      return { ok: false, status: 409, code: "INVALID_REFUND_STATUS", message: "Refund is no longer pending." };
    }
    await recordPlatformAudit({
      actorUserId: session.user.id,
      action: "REFUND_APPROVED",
      targetType: "REFUND",
      targetId: refundId,
      reason: note || null,
      summary: `Approved refund request ${refundId.slice(0, 8)}`,
    });
    return { ok: true, ...(await listRefundManagement()) };
  }

  if (refund.gatewayProvider === "MOCK_SANDBOX") {
    if (!isMockPaymentsEnabled() || refund.payment?.provider !== "MOCK_SANDBOX" ||
        refund.payment.status !== "VERIFIED") {
      return { ok: false, status: 409, code: "MOCK_REFUND_UNAVAILABLE", message: "A verified sandbox payment and development mock mode are required." };
    }
    const result = await executeAdminGraphql(
      `mutation ProcessMockRefund($id: UUID!, $reference: String!, $now: Timestamp!) {
        subscriptionRefund_updateMany(
          where: { id: { eq: $id }, status: { eq: "APPROVED" }, gatewayProvider: { eq: "MOCK_SANDBOX" } }
          data: { status: "PROCESSED", gatewayRefundId: $reference, processedAt: $now, updatedAt: $now,
                  gatewayResponseNote: "Simulated refund. No money transferred." }
        )
      }`,
      { id: refundId, reference: "mock_refund_" + refundId, now: new Date().toISOString() }
    );
    if (result.subscriptionRefund_updateMany !== 1) {
      return { ok: false, status: 409, code: "INVALID_REFUND_STATUS", message: "Refund is no longer approved." };
    }
    await recordPlatformAudit({
      actorUserId: session.user.id, action: "MOCK_REFUND_PROCESSED", targetType: "REFUND",
      targetId: refundId, summary: "Simulated a sandbox refund without money movement.",
    });
    return { ok: true, ...(await listRefundManagement()) };
  }

  const gwCatalog = getDetectedGatewayCatalog();
  const matchedGw = gwCatalog.find((g) => g.id === String(refund.gatewayProvider || "").toUpperCase());
  if (!matchedGw || !matchedGw.supportsRefunds) {
    return {
      ok: false,
      status: 409,
      code: "GATEWAY_REFUND_UNAVAILABLE",
      message: `Live refund API is not configured for provider "${refund.gatewayProvider || "UNKNOWN"}". Refunds must only be processed through an active payment gateway integration.`,
    };
  }

  return {
    ok: false,
    status: 501,
    code: "GATEWAY_ADAPTER_REQUIRED",
    message: "No automated refund dispatch adapter is enabled in this runtime. Execute the refund directly in your payment gateway dashboard and record the gateway refund reference.",
  };
}

// ---------------------------------------------------------------------------
// 5. Tax Management (Preserves historical invoice calculations!)
// ---------------------------------------------------------------------------

export async function getTaxManagement() {
  const gstEnv = getPlatformGstConfig();
  const stored = await getPlatformConfigRecord("TAX_SETTINGS", { rates: [] });
  const data = await executeAdminGraphql(Q_FINANCIAL_BASE, {});
  const invoices = (data?.billingInvoices || []).sort((a, b) =>
    String(b.issuedAt || "").localeCompare(String(a.issuedAt || ""))
  );

  const rates = Array.isArray(stored.value?.rates) ? stored.value.rates : [];
  const totalTaxCollected = Number(
    invoices.reduce((acc, inv) => acc + Number(inv.taxAmount || 0), 0).toFixed(2)
  );

  return {
    envGstConfig: gstEnv,
    rates,
    invoices: invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      buyerName: inv.buyerName,
      buyerGstin: inv.buyerGstin || "-",
      planCode: inv.planCode,
      subtotalAmount: Number(inv.subtotalAmount || 0),
      taxRate: inv.taxRate ?? null,
      taxAmount: Number(inv.taxAmount || 0),
      totalAmount: Number(inv.totalAmount || 0),
      currency: inv.currency || "INR",
      documentType: inv.documentType,
      issuedAt: inv.issuedAt,
    })),
    summary: {
      totalInvoices: invoices.length,
      totalTaxCollected,
      activeRate:
        rates.find((r) => r.isActive)?.ratePercent ??
        gstEnv.gstRate ??
        null,
    },
    version: stored.version || 0,
    note: "Changes to tax rules apply prospectively only. Existing issued invoices retain their original immutable tax calculations.",
  };
}

export async function addTaxRateConfig(session, body) {
  const invalid = validateBooleans(body, ["isActive"]);
  if (invalid) return invalid;
  const label = String(body?.label || "").trim().slice(0, 80);
  const taxCode = String(body?.taxCode || "GST").trim().toUpperCase().slice(0, 30);
  const ratePercent = body?.ratePercent;
  const effectiveFrom = String(body?.effectiveFrom || "").trim();
  const hsnSacCode = body?.hsnSacCode ? String(body.hsnSacCode).trim().slice(0, 20) : null;

  if (!label || !Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 100) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Valid tax label and rate percentage (0–100) are required.",
    };
  }
  if (!validCalendarDate(effectiveFrom)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "A valid effective date (YYYY-MM-DD) is required." };
  }

  const current = await getPlatformConfigRecord("TAX_SETTINGS", { rates: [] });
  const existingRates = Array.isArray(current.value?.rates) ? current.value.rates : [];
  const nextRates = [
    {
      id: `tax_${Date.now()}`,
      label,
      taxCode,
      ratePercent: Number(ratePercent.toFixed(2)),
      hsnSacCode,
      effectiveFrom,
      isActive: body?.isActive !== false,
      createdAt: new Date().toISOString(),
      createdByUserId: session.user.id,
    },
    ...existingRates.map((r) => (body?.isActive !== false ? { ...r, isActive: false } : r)),
  ];

  await upsertPlatformConfigRecord({
    configKey: "TAX_SETTINGS",
    category: "FINANCE",
    value: { rates: nextRates },
    updatedByUserId: session.user.id,
  });

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "TAX_CONFIG_UPDATED",
    targetType: "TAX_CONFIG",
    summary: `Added prospective tax rule "${label}" (${ratePercent}%) effective ${effectiveFrom}`,
    metadata: { label, taxCode, ratePercent, effectiveFrom, hsnSacCode },
  });

  return { ok: true, ...(await getTaxManagement()) };
}

// ---------------------------------------------------------------------------
// 6. Financial Reports
// ---------------------------------------------------------------------------

export async function generateFinancialReport({
  reportType = "REVENUE",
  fromDate = "",
  toDate = "",
} = {}) {
  const type = String(reportType || "REVENUE").toUpperCase();
  const data = await executeAdminGraphql(Q_FINANCIAL_BASE, {});
  const payments = data?.subscriptionPayments || [];
  const invoices = data?.billingInvoices || [];
  const refunds = data?.subscriptionRefunds || [];

  if (type === "REFUND") {
    const rows = filterByDate(refunds, (r) => r.createdAt, fromDate, toDate);
    const totalAmount = rows.reduce((a, r) => a + Number(r.refundAmount || 0), 0);
    return {
      reportType: "REFUND",
      fromDate,
      toDate,
      summary: { totalRecords: rows.length, totalAmount: Number(totalAmount.toFixed(2)), currency: "INR" },
      rows: rows.map((r) => ({
        id: r.id,
        business: r.business?.name || "-",
        amount: Number(r.refundAmount || 0),
        status: r.status,
        reason: r.reason,
        date: r.createdAt,
        provider: r.gatewayProvider || "-",
      })),
    };
  }

  if (type === "TAX") {
    const rows = filterByDate(invoices, (i) => i.issuedAt, fromDate, toDate);
    const totalTax = rows.reduce((a, i) => a + Number(i.taxAmount || 0), 0);
    const totalSubtotal = rows.reduce((a, i) => a + Number(i.subtotalAmount || 0), 0);
    return {
      reportType: "TAX",
      fromDate,
      toDate,
      summary: {
        totalRecords: rows.length,
        totalSubtotal: Number(totalSubtotal.toFixed(2)),
        totalTax: Number(totalTax.toFixed(2)),
        currency: "INR",
      },
      rows: rows.map((i) => ({
        invoiceNumber: i.invoiceNumber,
        business: i.buyerName,
        gstin: i.buyerGstin || "-",
        subtotal: Number(i.subtotalAmount || 0),
        taxRate: i.taxRate ?? 0,
        taxAmount: Number(i.taxAmount || 0),
        totalAmount: Number(i.totalAmount || 0),
        date: i.issuedAt,
      })),
    };
  }

  // REVENUE or PAYMENT report
  const summary = calculateBillingSummary(payments, { fromDate, toDate });
  const rows =
    type === "REVENUE"
      ? summary.deduplicatedPayments.filter(
          (p) => String(p.status || "").toUpperCase() === "VERIFIED" && !isSimulatedPaymentProvider(p.provider)
        )
      : summary.deduplicatedPayments;

  const totalAmount = rows.reduce((a, p) => a + Number(p.amount || 0), 0);
  return {
    reportType: type === "PAYMENT" ? "PAYMENT" : "REVENUE",
    fromDate,
    toDate,
    summary: {
      totalRecords: rows.length,
      totalAmount: Number(totalAmount.toFixed(2)),
      verifiedRevenue: summary.totalVerifiedRevenue,
      pendingAmount: summary.pendingAmount,
      failedAmount: summary.failedAmount,
      currency: summary.currency,
    },
    rows: rows.map((p) => ({
      id: p.id,
      business: p.business?.name || "-",
      plan: formatPlanName(p.planCode),
      billingCycle: p.billingCycle,
      amount: Number(p.amount || 0),
      provider: p.provider || "-",
      status: p.status,
      date: p.verifiedAt || p.createdAt,
    })),
  };
}
