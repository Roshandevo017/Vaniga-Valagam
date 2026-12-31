import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { isValidUuid } from "@/lib/branch/service";

const Q_GET_INTENT = `
  query GetNormalizedIntent($id: UUID!) {
    posPaymentIntent(id: $id) {
      id businessId branchId saleOrderId counterId terminalId idempotencyKey txnRef
      method flowType provider environment merchantSource amount currency state
      confirmationType reconciliationState isSimulated latePayment providerRef
      providerPaymentId staticUpiId failureReason createdByUserId expiresAt verifiedAt
      createdAt updatedAt
    }
  }
`;

const Q_LIST_BIZ_INTENTS = `
  query ListNormalizedBizIntents($businessId: UUID!, $limit: Int!) {
    posPaymentIntents(
      where: { businessId: { eq: $businessId } }
      orderBy: [{ createdAt: DESC }]
      limit: $limit
    ) {
      id businessId branchId saleOrderId counterId terminalId idempotencyKey txnRef
      method flowType provider environment merchantSource amount currency state
      confirmationType reconciliationState isSimulated latePayment providerRef
      providerPaymentId staticUpiId failureReason createdByUserId expiresAt verifiedAt
      createdAt updatedAt
    }
  }
`;

const Q_LIST_SALE_INTENTS = `
  query ListNormalizedSaleIntents($businessId: UUID!, $saleOrderId: UUID!) {
    posPaymentIntents(
      where: { _and: [{ businessId: { eq: $businessId } }, { saleOrderId: { eq: $saleOrderId } }] }
      orderBy: [{ createdAt: DESC }]
      limit: 200
    ) {
      id businessId branchId saleOrderId counterId terminalId idempotencyKey txnRef
      method flowType provider environment merchantSource amount currency state
      confirmationType reconciliationState isSimulated latePayment providerRef
      providerPaymentId staticUpiId failureReason createdByUserId expiresAt verifiedAt
      createdAt updatedAt
    }
  }
`;

const Q_FIND_BY_PROVIDER_REF = `
  query FindNormalizedIntentByRef($businessId: UUID!, $provider: String!, $providerRef: String!) {
    posPaymentIntents(
      where: {
        _and: [
          { businessId: { eq: $businessId } }
          { provider: { eq: $provider } }
          { providerRef: { eq: $providerRef } }
        ]
      }
      limit: 1
    ) {
      id businessId branchId saleOrderId counterId terminalId idempotencyKey txnRef
      method flowType provider environment merchantSource amount currency state
      confirmationType reconciliationState isSimulated latePayment providerRef
      providerPaymentId staticUpiId failureReason createdByUserId expiresAt verifiedAt
      createdAt updatedAt
    }
  }
`;

const M_INSERT_INTENT = `
  mutation InsertNormalizedIntent(
    $id: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $saleOrderId: UUID
    $counterId: String
    $terminalId: String
    $idempotencyKey: String!
    $txnRef: String!
    $method: String!
    $flowType: String!
    $provider: String!
    $environment: String!
    $merchantSource: String
    $amount: Float!
    $currency: String!
    $state: String!
    $confirmationType: String
    $reconciliationState: String!
    $isSimulated: Boolean!
    $latePayment: Boolean!
    $providerRef: String
    $providerPaymentId: String
    $staticUpiId: String
    $failureReason: String
    $createdByUserId: UUID
    $expiresAt: Timestamp
    $verifiedAt: Timestamp
    $createdAt: Timestamp!
    $updatedAt: Timestamp!
  ) {
    posPaymentIntent_insert(
      data: {
        id: $id
        businessId: $businessId
        branchId: $branchId
        saleOrderId: $saleOrderId
        counterId: $counterId
        terminalId: $terminalId
        idempotencyKey: $idempotencyKey
        txnRef: $txnRef
        method: $method
        flowType: $flowType
        provider: $provider
        environment: $environment
        merchantSource: $merchantSource
        amount: $amount
        currency: $currency
        state: $state
        confirmationType: $confirmationType
        reconciliationState: $reconciliationState
        isSimulated: $isSimulated
        latePayment: $latePayment
        providerRef: $providerRef
        providerPaymentId: $providerPaymentId
        staticUpiId: $staticUpiId
        failureReason: $failureReason
        createdByUserId: $createdByUserId
        expiresAt: $expiresAt
        verifiedAt: $verifiedAt
        createdAt: $createdAt
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_UPDATE_INTENT = `
  mutation UpdateNormalizedIntent(
    $id: UUID!
    $state: String!
    $confirmationType: String
    $reconciliationState: String!
    $latePayment: Boolean!
    $providerRef: String
    $providerPaymentId: String
    $failureReason: String
    $verifiedAt: Timestamp
    $updatedAt: Timestamp!
  ) {
    posPaymentIntent_update(
      id: $id
      data: {
        state: $state
        confirmationType: $confirmationType
        reconciliationState: $reconciliationState
        latePayment: $latePayment
        providerRef: $providerRef
        providerPaymentId: $providerPaymentId
        failureReason: $failureReason
        verifiedAt: $verifiedAt
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_INSERT_WEBHOOK_EVENT = `
  mutation InsertNormalizedWebhookEvent(
    $businessId: UUID!
    $provider: String!
    $providerEventId: String!
    $eventType: String!
    $status: String!
    $errorCode: String
    $errorMessage: String
    $retryCount: Int!
    $latencyMs: Int
    $relatedIntentId: UUID
    $providerRef: String
    $receivedAt: Timestamp!
    $processedAt: Timestamp
  ) {
    merchantWebhookEvent_insert(
      data: {
        businessId: $businessId
        provider: $provider
        providerEventId: $providerEventId
        eventType: $eventType
        status: $status
        errorCode: $errorCode
        errorMessage: $errorMessage
        retryCount: $retryCount
        latencyMs: $latencyMs
        relatedIntentId: $relatedIntentId
        providerRef: $providerRef
        receivedAt: $receivedAt
        processedAt: $processedAt
      }
    )
  }
`;

const Q_LIST_WEBHOOK_EVENTS = `
  query ListNormalizedWebhookEvents($limit: Int!) {
    merchantWebhookEvents(orderBy: [{ receivedAt: DESC }], limit: $limit) {
      id businessId provider providerEventId eventType status errorCode errorMessage
      retryCount latencyMs relatedIntentId providerRef receivedAt processedAt
    }
  }
`;

export async function getNormalizedPaymentIntentById(id) {
  if (!isValidUuid(id)) return null;
  const data = await executeAdminGraphql(Q_GET_INTENT, { id });
  return data?.posPaymentIntent || null;
}

export async function listNormalizedIntentsForBusiness(businessId, { limit = 500 } = {}) {
  if (!isValidUuid(businessId)) return [];
  const data = await executeAdminGraphql(Q_LIST_BIZ_INTENTS, {
    businessId,
    limit: Math.max(1, Math.min(2000, Number(limit || 500))),
  });
  return data?.posPaymentIntents || [];
}

export async function listNormalizedIntentsForSale(saleOrderId, businessId) {
  if (!isValidUuid(saleOrderId) || !isValidUuid(businessId)) return [];
  const data = await executeAdminGraphql(Q_LIST_SALE_INTENTS, { businessId, saleOrderId });
  return data?.posPaymentIntents || [];
}

export async function findNormalizedIntentByProviderRef(businessId, provider, providerRef) {
  if (!isValidUuid(businessId) || !provider || !providerRef) return null;
  const data = await executeAdminGraphql(Q_FIND_BY_PROVIDER_REF, {
    businessId,
    provider: String(provider).toUpperCase(),
    providerRef: String(providerRef),
  });
  return data?.posPaymentIntents?.[0] || null;
}

export async function upsertNormalizedPaymentIntent(intent) {
  if (!intent || !isValidUuid(intent.id) || !isValidUuid(intent.businessId) || !isValidUuid(intent.branchId)) {
    return { ok: false, error: "Invalid intent identifiers" };
  }
  const existing = await getNormalizedPaymentIntentById(intent.id);
  const now = new Date().toISOString();
  const reconciliationState =
    intent.reconciliationState || (intent.state === "SUCCESS" ? "RECONCILED" : "PENDING");

  if (existing?.id) {
    await executeAdminGraphql(M_UPDATE_INTENT, {
      id: intent.id,
      state: String(intent.state || existing.state).slice(0, 20),
      confirmationType: intent.confirmationType || existing.confirmationType || null,
      reconciliationState: String(reconciliationState).slice(0, 20),
      latePayment: Boolean(intent.latePayment),
      providerRef: intent.providerRef || existing.providerRef || null,
      providerPaymentId: intent.providerPaymentId || existing.providerPaymentId || null,
      failureReason: intent.failureReason ? String(intent.failureReason).slice(0, 300) : null,
      verifiedAt: intent.verifiedAt || existing.verifiedAt || null,
      updatedAt: intent.updatedAt || now,
    });
    return { ok: true, action: "UPDATED" };
  }

  await executeAdminGraphql(M_INSERT_INTENT, {
    id: intent.id,
    businessId: intent.businessId,
    branchId: intent.branchId,
    saleOrderId: isValidUuid(intent.saleOrderId) ? intent.saleOrderId : null,
    counterId: intent.counterId ? String(intent.counterId).slice(0, 64) : null,
    terminalId: intent.terminalId ? String(intent.terminalId).slice(0, 80) : null,
    idempotencyKey: String(intent.idempotencyKey || intent.id).slice(0, 80),
    txnRef: String(intent.txnRef || `VV-${intent.id.slice(0, 8)}`).slice(0, 60),
    method: String(intent.method || "UPI").slice(0, 30),
    flowType: String(intent.flowType || "MANUAL").slice(0, 30),
    provider: String(intent.provider || "NONE").slice(0, 40),
    environment: String(intent.environment || "TEST").slice(0, 12),
    merchantSource: intent.merchantSource ? String(intent.merchantSource).slice(0, 30) : null,
    amount: Number(intent.amount || 0),
    currency: String(intent.currency || "INR").slice(0, 3),
    state: String(intent.state || "PENDING").slice(0, 20),
    confirmationType: intent.confirmationType ? String(intent.confirmationType).slice(0, 30) : null,
    reconciliationState: String(reconciliationState).slice(0, 20),
    isSimulated: Boolean(intent.isSimulated),
    latePayment: Boolean(intent.latePayment),
    providerRef: intent.providerRef ? String(intent.providerRef).slice(0, 120) : null,
    providerPaymentId: intent.providerPaymentId ? String(intent.providerPaymentId).slice(0, 120) : null,
    staticUpiId: intent.staticUpiId ? String(intent.staticUpiId).slice(0, 120) : null,
    failureReason: intent.failureReason ? String(intent.failureReason).slice(0, 300) : null,
    createdByUserId: isValidUuid(intent.createdByUserId) ? intent.createdByUserId : null,
    expiresAt: intent.expiresAt || null,
    verifiedAt: intent.verifiedAt || null,
    createdAt: intent.createdAt || now,
    updatedAt: intent.updatedAt || now,
  });
  return { ok: true, action: "INSERTED" };
}

export async function recordNormalizedWebhookEvent(ev) {
  if (!ev || !isValidUuid(ev.businessId) || !ev.provider || !ev.providerEventId) {
    return { ok: false, error: "Invalid webhook event identifiers" };
  }
  const now = new Date().toISOString();
  try {
    await executeAdminGraphql(M_INSERT_WEBHOOK_EVENT, {
      businessId: ev.businessId,
      provider: String(ev.provider).toUpperCase().slice(0, 40),
      providerEventId: String(ev.providerEventId).slice(0, 160),
      eventType: String(ev.eventType || "payment.updated").slice(0, 80),
      status: String(ev.status || "RECEIVED").slice(0, 30),
      errorCode: ev.errorCode ? String(ev.errorCode).slice(0, 80) : null,
      errorMessage: ev.errorMessage ? String(ev.errorMessage).slice(0, 300) : null,
      retryCount: Math.max(0, Number(ev.retryCount || 0)),
      latencyMs: Number.isFinite(Number(ev.latencyMs)) ? Math.max(0, Math.round(Number(ev.latencyMs))) : null,
      relatedIntentId: isValidUuid(ev.relatedIntentId) ? ev.relatedIntentId : null,
      providerRef: ev.providerRef ? String(ev.providerRef).slice(0, 120) : null,
      receivedAt: ev.receivedAt || now,
      processedAt: ev.processedAt || null,
    });
    return { ok: true, duplicate: false };
  } catch (err) {
    if (String(err?.message || "").toLowerCase().includes("unique")) {
      return { ok: true, duplicate: true };
    }
    throw err;
  }
}

export async function listNormalizedWebhookEvents({ limit = 200, provider = "ALL", fromDate = "", toDate = "" } = {}) {
  const data = await executeAdminGraphql(Q_LIST_WEBHOOK_EVENTS, {
    limit: Math.max(1, Math.min(1000, Number(limit || 200))),
  });
  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00.000Z`).getTime() : null;
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999Z`).getTime() : null;
  return (data?.merchantWebhookEvents || []).filter((row) => {
    if (provider && provider !== "ALL" && String(row.provider).toUpperCase() !== String(provider).toUpperCase()) return false;
    const ms = new Date(row.receivedAt || 0).getTime();
    if (fromMs && ms < fromMs) return false;
    if (toMs && ms > toMs) return false;
    return true;
  });
}
