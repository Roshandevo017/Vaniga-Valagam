import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";

export const KHATA_FEATURE_KEY = "KHATA_LEDGER";
export const KHATA_TARGET_TYPE = "KHATA_ENTRY";
export const KHATA_PAYMENT_METHODS = ["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"];
export const KHATA_ENTRY_TYPES = [
  "CREDIT_SALE",
  "PAYMENT_RECEIVED",
  "ADVANCE_PAYMENT",
  "SALES_RETURN_CREDIT",
  "ADJUSTMENT_DEBIT",
  "ADJUSTMENT_CREDIT",
  "REVERSAL",
];

const globalForKhata = globalThis;
if (!globalForKhata.__vvKhataLocks) {
  globalForKhata.__vvKhataLocks = new Map();
}
const khataLocks = globalForKhata.__vvKhataLocks;

async function withKhataLock(key, fn) {
  const prev = khataLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => current);
  khataLocks.set(key, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (khataLocks.get(key) === chained) {
      khataLocks.delete(key);
    }
  }
}

export function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function parseJsonSafe(raw, fallback = {}) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function settingsKey(businessId) {
  return `KHATA_SETTINGS:${businessId}`;
}

function accountKey(customerId) {
  return `KHATA_ACC:${customerId}`;
}

export function getKhataPermissionsForSession(session) {
  const role = session?.user?.role;
  const perms = session?.user?.permissions || [];
  const isOwnerOrAdmin =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;
  const isManager =
    isOwnerOrAdmin ||
    role === USER_ROLES.BRANCH_MANAGER ||
    hasPermission(perms, "pos:refund");
  const canView =
    isManager ||
    hasPermission(perms, "crm:read") ||
    hasPermission(perms, "pos:write");
  const canCreateCreditSale =
    isManager || hasPermission(perms, "pos:write");
  const canRecordPayment =
    isManager ||
    hasPermission(perms, "pos:write") ||
    hasPermission(perms, "crm:write");
  const canManageLimits = isOwnerOrAdmin || role === USER_ROLES.BRANCH_MANAGER;
  const canApproveOverLimit = isManager;
  const canReverseOrAdjust = isOwnerOrAdmin || role === USER_ROLES.BRANCH_MANAGER;

  return {
    isOwnerOrAdmin,
    isManager,
    canView,
    canCreateCreditSale,
    canRecordPayment,
    canManageLimits,
    canApproveOverLimit,
    canReverseOrAdjust,
  };
}

export async function checkKhataEntitlement(businessId) {
  let planCode = "FREE";
  try {
    const data = await executeAdminGraphql(
      `query GetPlanForKhata($businessId: UUID!) {
        businessSubscriptions(where: { businessId: { eq: $businessId } }) {
          planCode status createdAt
        }
      }`,
      { businessId }
    );
    const subs = (data?.businessSubscriptions || []).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
    const active = subs.find((s) => s.status === "ACTIVE" || s.status === "TRIAL") || subs[0];
    if (active?.planCode) planCode = active.planCode;
  } catch {
    // default FREE
  }
  const allowed = await isPlatformFeatureEnabledForBusiness(
    businessId,
    planCode,
    KHATA_FEATURE_KEY
  );
  return { allowed, planCode, featureKey: KHATA_FEATURE_KEY };
}

export function defaultKhataSettings() {
  return {
    enabled: true,
    defaultCreditLimit: 10000,
    defaultDueDays: 30,
    allowOverLimitWithApproval: true,
    reminderSchedule: {
      enabled: true,
      daysBeforeDue: 3,
      overdueRepeatDays: 7,
      sendOnPaymentReceived: true,
    },
  };
}

export async function getKhataSettings(businessId) {
  const defaults = defaultKhataSettings();
  if (!isValidUuid(businessId)) return defaults;
  const rec = await getPlatformConfigRecord(settingsKey(businessId), defaults);
  const v = rec.value || {};
  return {
    ...defaults,
    ...v,
    reminderSchedule: {
      ...defaults.reminderSchedule,
      ...(v.reminderSchedule || {}),
    },
  };
}

export async function updateKhataSettings(session, body) {
  const businessId = session.business?.id;
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }
  const numericChecks = [
    ["defaultCreditLimit", body?.defaultCreditLimit],
    ["defaultDueDays", body?.defaultDueDays],
    ["daysBeforeDue", body?.reminderSchedule?.daysBeforeDue],
    ["overdueRepeatDays", body?.reminderSchedule?.overdueRepeatDays],
  ];
  for (const [label, raw] of numericChecks) {
    if (raw !== undefined && raw !== null && raw !== "" && !Number.isFinite(Number(raw))) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: `${label} must be a valid finite number.` };
    }
  }
  const current = await getKhataSettings(businessId);
  const next = {
    enabled: body?.enabled !== undefined ? Boolean(body.enabled) : current.enabled,
    defaultCreditLimit: Math.max(
      0,
      round2(body?.defaultCreditLimit ?? current.defaultCreditLimit)
    ),
    defaultDueDays: Math.max(
      1,
      Math.min(365, Math.floor(Number(body?.defaultDueDays ?? current.defaultDueDays) || 30))
    ),
    allowOverLimitWithApproval:
      body?.allowOverLimitWithApproval !== undefined
        ? Boolean(body.allowOverLimitWithApproval)
        : current.allowOverLimitWithApproval,
    reminderSchedule: {
      enabled:
        body?.reminderSchedule?.enabled !== undefined
          ? Boolean(body.reminderSchedule.enabled)
          : current.reminderSchedule.enabled,
      daysBeforeDue: Math.max(
        0,
        Math.min(60, Math.floor(Number(body?.reminderSchedule?.daysBeforeDue ?? current.reminderSchedule.daysBeforeDue)))
      ),
      overdueRepeatDays: Math.max(
        1,
        Math.min(90, Math.floor(Number(body?.reminderSchedule?.overdueRepeatDays ?? current.reminderSchedule.overdueRepeatDays)))
      ),
      sendOnPaymentReceived:
        body?.reminderSchedule?.sendOnPaymentReceived !== undefined
          ? Boolean(body.reminderSchedule.sendOnPaymentReceived)
          : current.reminderSchedule.sendOnPaymentReceived,
    },
  };
  await upsertPlatformConfigRecord({
    configKey: settingsKey(businessId),
    category: "KHATA_SETTINGS",
    value: next,
    updatedByUserId: session.user.id,
  });
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "KHATA_SETTINGS_UPDATED",
    targetType: "BUSINESS",
    targetId: businessId,
    businessName: session.business?.name || null,
    summary: `Updated Khata settings (default limit ₹${next.defaultCreditLimit}, due ${next.defaultDueDays}d)`,
  });
  return { ok: true, settings: next };
}

export async function getCustomerCreditAccountRecord(businessId, customerId) {
  if (!isValidUuid(customerId)) return null;
  const rec = await getPlatformConfigRecord(accountKey(customerId), null);
  if (!rec.exists || !rec.value) return null;
  if (rec.value.businessId && rec.value.businessId !== businessId) return null;
  return rec.value;
}

export async function listAllBusinessKhataEntries(businessId) {
  const data = await executeAdminGraphql(
    `query ListKhataEntries {
      platformAuditLogs(where: { targetType: { eq: "KHATA_ENTRY" } }, orderBy: [{ createdAt: ASC }], limit: 2000) {
        id
        actorUserId
        action
        targetId
        businessName
        reason
        result
        summary
        metadataJson
        createdAt
      }
    }`,
    {}
  );
  return (data?.platformAuditLogs || [])
    .map((row) => {
      const meta = parseJsonSafe(row.metadataJson, {});
      return {
        id: row.id,
        businessId: meta.businessId || null,
        branchId: meta.branchId || null,
        customerId: row.targetId || meta.customerId || null,
        customerName: meta.customerName || "",
        entryType: row.action || meta.entryType || "ADJUSTMENT_DEBIT",
        direction: meta.direction || (Number(meta.signedAmount || 0) < 0 ? "CREDIT" : "DEBIT"),
        amount: round2(meta.amount || 0),
        signedAmount: round2(meta.signedAmount || 0),
        balanceBefore: round2(meta.balanceBefore || 0),
        balanceAfter: round2(meta.balanceAfter || 0),
        paymentMethod: meta.paymentMethod || null,
        receiptNumber: meta.receiptNumber || null,
        referenceNumber: meta.referenceNumber || null,
        saleOrderId: meta.saleOrderId || null,
        saleNumber: meta.saleNumber || null,
        dueDate: meta.dueDate || null,
        reversesEntryId: meta.reversesEntryId || null,
        managerApprovedByUserId: meta.managerApprovedByUserId || null,
        managerApprovalReason: meta.managerApprovalReason || null,
        note: meta.note || "",
        idempotencyKey: row.reason || null,
        summary: row.summary || "",
        createdByUserId: row.actorUserId || meta.createdByUserId || null,
        createdAt: row.createdAt,
      };
    })
    .filter((e) => !businessId || e.businessId === businessId);
}

export async function getCustomerKhataEntries(businessId, customerId) {
  const data = await executeAdminGraphql(
    `query ListCustomerKhataEntries($customerId: UUID!) {
      platformAuditLogs(
        where: {
          _and: [
            { targetType: { eq: "KHATA_ENTRY" } },
            { targetId: { eq: $customerId } }
          ]
        }
        orderBy: [{ createdAt: ASC }]
        limit: 1000
      ) {
        id
        actorUserId
        action
        targetId
        reason
        result
        summary
        metadataJson
        createdAt
      }
    }`,
    { customerId }
  );
  return (data?.platformAuditLogs || [])
    .map((row) => {
      const meta = parseJsonSafe(row.metadataJson, {});
      return {
        id: row.id,
        businessId: meta.businessId || null,
        branchId: meta.branchId || null,
        customerId: row.targetId || meta.customerId || null,
        customerName: meta.customerName || "",
        entryType: row.action || meta.entryType,
        direction: meta.direction || "DEBIT",
        amount: round2(meta.amount || 0),
        signedAmount: round2(meta.signedAmount || 0),
        balanceBefore: round2(meta.balanceBefore || 0),
        balanceAfter: round2(meta.balanceAfter || 0),
        paymentMethod: meta.paymentMethod || null,
        receiptNumber: meta.receiptNumber || null,
        referenceNumber: meta.referenceNumber || null,
        saleOrderId: meta.saleOrderId || null,
        saleNumber: meta.saleNumber || null,
        dueDate: meta.dueDate || null,
        reversesEntryId: meta.reversesEntryId || null,
        managerApprovedByUserId: meta.managerApprovedByUserId || null,
        managerApprovalReason: meta.managerApprovalReason || null,
        note: meta.note || "",
        idempotencyKey: row.reason || null,
        summary: row.summary || "",
        createdByUserId: row.actorUserId || meta.createdByUserId || null,
        createdAt: row.createdAt,
      };
    })
    .filter((e) => e.businessId === businessId);
}

/**
 * Pure FIFO aging & balance calculator for a customer's immutable ledger.
 * Positive balance = customer owes business (outstanding).
 * Negative balance = customer has advance credit.
 */
export function computeCustomerLedgerSummary(entries = [], nowDate = new Date()) {
  let outstandingBalance = 0;
  let totalDebits = 0;
  let totalCredits = 0;
  let overdueAmount = 0;
  let nextDueDate = null;
  let lastTransactionAt = null;
  let lastPaymentAt = null;

  const aging = {
    bucket0to30: 0,
    bucket31to60: 0,
    bucket61to90: 0,
    bucket90Plus: 0,
  };

  const openDebits = [];
  const reversedIds = new Set(
    entries.filter((e) => e.entryType === "REVERSAL" && e.reversesEntryId).map((e) => e.reversesEntryId)
  );

  for (const e of entries) {
    const signed = round2(e.signedAmount);
    outstandingBalance = round2(outstandingBalance + signed);
    if (signed > 0) {
      totalDebits = round2(totalDebits + signed);
      openDebits.push({
        amountRemaining: signed,
        createdAt: e.createdAt,
        dueDate: e.dueDate || e.createdAt,
      });
    } else if (signed < 0) {
      totalCredits = round2(totalCredits + Math.abs(signed));
      if (["PAYMENT_RECEIVED", "ADVANCE_PAYMENT"].includes(e.entryType)) {
        lastPaymentAt = e.createdAt;
      }
      // Apply credit FIFO against open debits
      let creditToApply = Math.abs(signed);
      for (const d of openDebits) {
        if (creditToApply <= 0) break;
        const used = Math.min(d.amountRemaining, creditToApply);
        d.amountRemaining = round2(d.amountRemaining - used);
        creditToApply = round2(creditToApply - used);
      }
    }
    lastTransactionAt = e.createdAt;
  }

  const nowMs = nowDate.getTime();
  for (const d of openDebits) {
    if (d.amountRemaining <= 0) continue;
    const ageDays = Math.max(0, Math.floor((nowMs - new Date(d.createdAt).getTime()) / 86_400_000));
    if (ageDays <= 30) aging.bucket0to30 = round2(aging.bucket0to30 + d.amountRemaining);
    else if (ageDays <= 60) aging.bucket31to60 = round2(aging.bucket31to60 + d.amountRemaining);
    else if (ageDays <= 90) aging.bucket61to90 = round2(aging.bucket61to90 + d.amountRemaining);
    else aging.bucket90Plus = round2(aging.bucket90Plus + d.amountRemaining);

    if (d.dueDate) {
      const dueMs = new Date(d.dueDate).getTime();
      if (Number.isFinite(dueMs)) {
        if (dueMs < nowMs) {
          overdueAmount = round2(overdueAmount + d.amountRemaining);
        } else if (!nextDueDate || dueMs < new Date(nextDueDate).getTime()) {
          nextDueDate = d.dueDate;
        }
      }
    }
  }

  return {
    outstandingBalance: outstandingBalance > 0 ? outstandingBalance : 0,
    advanceBalance: outstandingBalance < 0 ? round2(Math.abs(outstandingBalance)) : 0,
    netBalance: outstandingBalance,
    totalDebits,
    totalCredits,
    overdueAmount,
    nextDueDate,
    isOverdue: overdueAmount > 0,
    lastTransactionAt,
    lastPaymentAt,
    aging,
    reversedEntryIds: Array.from(reversedIds),
  };
}

export async function getCustomerCreditSnapshot(businessId, customerId) {
  const [settings, account, entries] = await Promise.all([
    getKhataSettings(businessId),
    getCustomerCreditAccountRecord(businessId, customerId),
    getCustomerKhataEntries(businessId, customerId),
  ]);
  const summary = computeCustomerLedgerSummary(entries);
  const isEnabled = account ? Boolean(account.isEnabled) : false;
  const creditLimit = account ? round2(account.creditLimit) : round2(settings.defaultCreditLimit);
  const dueDays = account ? Number(account.dueDays || settings.defaultDueDays) : settings.defaultDueDays;
  const availableCredit = round2(Math.max(0, creditLimit - summary.outstandingBalance + summary.advanceBalance));

  return {
    customerId,
    hasAccount: Boolean(account),
    isEnabled,
    creditLimit,
    dueDays,
    notes: account?.notes || "",
    availableCredit,
    ...summary,
  };
}

export async function upsertCustomerCreditAccount(session, customerId, body) {
  const businessId = session.business?.id;
  if (!isValidUuid(businessId) || !isValidUuid(customerId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid business and customerId required." };
  }
  const custData = await executeAdminGraphql(
    `query GetCustForKhata($id: UUID!) { customer(id: $id) { id businessId fullName phone } }`,
    { id: customerId }
  );
  const customer = custData?.customer;
  if (!customer || customer.businessId !== businessId) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Customer not found in this business." };
  }

  const settings = await getKhataSettings(businessId);
  const existing = await getCustomerCreditAccountRecord(businessId, customerId);
  const creditLimit = round2(body?.creditLimit ?? existing?.creditLimit ?? settings.defaultCreditLimit);
  if (!Number.isFinite(creditLimit) || creditLimit < 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Credit limit must be a non-negative amount." };
  }
  const dueDays = Math.max(
    1,
    Math.min(365, Math.floor(Number(body?.dueDays ?? existing?.dueDays ?? settings.defaultDueDays) || 30))
  );
  const isEnabled = body?.isEnabled !== undefined ? Boolean(body.isEnabled) : existing ? Boolean(existing.isEnabled) : true;
  const notes = String(body?.notes ?? existing?.notes ?? "").trim().slice(0, 300);

  const next = {
    businessId,
    customerId,
    isEnabled,
    creditLimit,
    dueDays,
    notes,
    updatedByUserId: session.user.id,
    updatedAt: new Date().toISOString(),
    createdAt: existing?.createdAt || new Date().toISOString(),
  };

  await upsertPlatformConfigRecord({
    configKey: accountKey(customerId),
    category: "KHATA_ACCOUNT",
    value: next,
    updatedByUserId: session.user.id,
  });

  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: existing ? "KHATA_ACCOUNT_UPDATED" : "KHATA_ACCOUNT_CREATED",
    targetType: "CUSTOMER",
    targetId: customerId,
    businessName: session.business?.name || null,
    summary: `Khata account ${isEnabled ? "enabled" : "disabled"} for ${customer.fullName} (limit ₹${creditLimit.toFixed(2)})`,
  });

  return {
    ok: true,
    account: await getCustomerCreditSnapshot(businessId, customerId),
  };
}

function generateReceiptNumber(prefix = "KHT") {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${d}-${rand}`;
}

async function appendImmutableKhataEntry({
  businessId,
  branchId = null,
  customerId,
  customerName = "",
  actorUserId = null,
  entryType,
  direction,
  amount,
  paymentMethod = null,
  receiptNumber = null,
  referenceNumber = null,
  saleOrderId = null,
  saleNumber = null,
  dueDate = null,
  reversesEntryId = null,
  managerApprovedByUserId = null,
  managerApprovalReason = null,
  note = "",
  idempotencyKey = null,
  summary,
}) {
  const absAmount = round2(Math.abs(Number(amount || 0)));
  if (!Number.isFinite(absAmount) || absAmount <= 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Transaction amount must be positive." };
  }
  const signedAmount = direction === "DEBIT" ? absAmount : -absAmount;
  const idemKey = idempotencyKey
    ? `khata:${businessId}:${String(idempotencyKey).slice(0, 180)}`
    : `khata:${businessId}:${customerId}:${entryType}:${crypto.randomUUID()}`;

  return withKhataLock(`${businessId}:${customerId}`, async () => {
    // Durable idempotency check
    if (idempotencyKey) {
      const dupData = await executeAdminGraphql(
        `query FindDupKhata($reason: String!) {
          platformAuditLogs(
            where: {
              _and: [
                { targetType: { eq: "KHATA_ENTRY" } },
                { reason: { eq: $reason } }
              ]
            }
            limit: 1
          ) { id action summary metadataJson createdAt }
        }`,
        { reason: idemKey }
      );
      if (dupData?.platformAuditLogs?.length > 0) {
        return {
          ok: false,
          status: 409,
          code: "DUPLICATE_ENTRY",
          message: "This Khata transaction has already been recorded.",
          existing: dupData.platformAuditLogs[0],
        };
      }
    }

    const existingEntries = await getCustomerKhataEntries(businessId, customerId);
    const currentSummary = computeCustomerLedgerSummary(existingEntries);
    const balanceBefore = currentSummary.netBalance;
    const balanceAfter = round2(balanceBefore + signedAmount);
    const generatedReceipt = receiptNumber || generateReceiptNumber(entryType === "CREDIT_SALE" ? "KCS" : "KHT");

    const meta = {
      businessId,
      branchId: branchId || null,
      customerId,
      customerName: String(customerName || "").slice(0, 120),
      entryType,
      direction,
      amount: absAmount,
      signedAmount,
      balanceBefore,
      balanceAfter,
      paymentMethod: paymentMethod || null,
      receiptNumber: generatedReceipt,
      referenceNumber: referenceNumber ? String(referenceNumber).slice(0, 80) : null,
      saleOrderId: saleOrderId || null,
      saleNumber: saleNumber || null,
      dueDate: dueDate || null,
      reversesEntryId: reversesEntryId || null,
      managerApprovedByUserId: managerApprovedByUserId || null,
      managerApprovalReason: managerApprovalReason ? String(managerApprovalReason).slice(0, 200) : null,
      note: String(note || "").slice(0, 300),
      createdByUserId: actorUserId || null,
      createdAt: new Date().toISOString(),
    };

    const res = await executeAdminGraphql(
      `mutation InsertKhataEntry(
        $actorUserId: UUID
        $action: String!
        $targetId: UUID!
        $reason: String!
        $summary: String!
        $metadataJson: String!
      ) {
        platformAuditLog_insert(
          data: {
            actorUserId: $actorUserId
            action: $action
            targetType: "KHATA_ENTRY"
            targetId: $targetId
            reason: $reason
            result: "SUCCESS"
            summary: $summary
            metadataJson: $metadataJson
          }
        )
      }`,
      {
        actorUserId: isValidUuid(actorUserId) ? actorUserId : null,
        action: entryType,
        targetId: customerId,
        reason: idemKey,
        summary: String(summary || `${entryType} ₹${absAmount.toFixed(2)} (${customerName})`).slice(0, 255),
        metadataJson: JSON.stringify(meta),
      }
    );

    return {
      ok: true,
      entry: {
        id: res?.platformAuditLog_insert?.id || null,
        ...meta,
        idempotencyKey: idemKey,
      },
    };
  });
}

/**
 * Validates whether a POS credit sale is permitted before committing the SaleOrder.
 */
export async function validatePosCreditSale({
  session,
  customer,
  creditAmount,
  managerApproval = false,
  managerApprovalReason = "",
}) {
  const businessId = session.business?.id;
  if (!customer) {
    return {
      ok: false,
      status: 422,
      code: "CUSTOMER_REQUIRED",
      message: "Select a registered customer to create a Credit / Pay Later sale.",
    };
  }
  const entitlement = await checkKhataEntitlement(businessId);
  if (!entitlement.allowed) {
    return {
      ok: false,
      status: 403,
      code: "PLAN_RESTRICTED",
      message: `Digital Khata credit sales are not included in your ${entitlement.planCode} plan.`,
    };
  }
  const perms = getKhataPermissionsForSession(session);
  if (!perms.canCreateCreditSale) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "You are not authorized to process credit sales.",
    };
  }

  const [settings, snapshot] = await Promise.all([
    getKhataSettings(businessId),
    getCustomerCreditSnapshot(businessId, customer.id),
  ]);
  if (!settings.enabled) {
    return {
      ok: false,
      status: 403,
      code: "KHATA_DISABLED",
      message: "Credit facility (Khata) is currently disabled for this business.",
    };
  }
  if (!snapshot.isEnabled) {
    return {
      ok: false,
      status: 403,
      code: "CREDIT_NOT_ENABLED",
      message: `Credit facility is not enabled for ${customer.fullName}. Enable it in Digital Khata first.`,
    };
  }

  const projectedBalance = round2(snapshot.netBalance + creditAmount);
  const exceedsLimit = projectedBalance > snapshot.creditLimit;
  let managerApprovedByUserId = null;

  if (exceedsLimit) {
    if (!settings.allowOverLimitWithApproval) {
      return {
        ok: false,
        status: 422,
        code: "CREDIT_LIMIT_EXCEEDED",
        message: `Credit limit exceeded for ${customer.fullName}. Available: ₹${snapshot.availableCredit.toFixed(2)}, requested credit: ₹${creditAmount.toFixed(2)}.`,
      };
    }
    if (!managerApproval) {
      return {
        ok: false,
        status: 422,
        code: "MANAGER_APPROVAL_REQUIRED",
        message: `Credit limit (₹${snapshot.creditLimit.toFixed(2)}) would be exceeded (projected ₹${projectedBalance.toFixed(2)}). Manager approval is required.`,
      };
    }
    if (!perms.canApproveOverLimit) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: "Only a Branch Manager, Business Admin, or Owner can approve exceeding a credit limit.",
      };
    }
    managerApprovedByUserId = session.user.id;
  }

  const dueDate = new Date(Date.now() + (snapshot.dueDays || settings.defaultDueDays) * 86_400_000).toISOString();
  return {
    ok: true,
    snapshot,
    dueDate,
    managerApprovedByUserId,
    managerApprovalReason: exceedsLimit ? String(managerApprovalReason || "Manager approved over-limit sale").slice(0, 200) : null,
  };
}

export async function recordCreditSaleEntry({
  businessId,
  branchId,
  customer,
  saleOrderId,
  saleNumber,
  amount,
  dueDate,
  actorUserId,
  managerApprovedByUserId = null,
  managerApprovalReason = null,
  note = "",
}) {
  return appendImmutableKhataEntry({
    businessId,
    branchId,
    customerId: customer.id,
    customerName: customer.fullName,
    actorUserId,
    entryType: "CREDIT_SALE",
    direction: "DEBIT",
    amount,
    saleOrderId,
    saleNumber,
    dueDate,
    managerApprovedByUserId,
    managerApprovalReason,
    note: note || `Credit sale ${saleNumber}`,
    idempotencyKey: `sale:${saleOrderId}`,
    summary: `Credit sale ${saleNumber} • ₹${round2(amount).toFixed(2)} (${customer.fullName})`,
  });
}

export async function recordSalesReturnCreditEntry({
  businessId,
  branchId,
  customerId,
  customerName,
  saleOrderId,
  saleNumber,
  returnId,
  amount,
  actorUserId,
  reason = "",
}) {
  return appendImmutableKhataEntry({
    businessId,
    branchId,
    customerId,
    customerName,
    actorUserId,
    entryType: "SALES_RETURN_CREDIT",
    direction: "CREDIT",
    amount,
    saleOrderId,
    saleNumber,
    note: reason || `Sales return credit for ${saleNumber}`,
    idempotencyKey: `return:${returnId}`,
    summary: `Sales return credit ${saleNumber} • ₹${round2(amount).toFixed(2)}`,
  });
}

export async function recordKhataPayment(session, body) {
  const businessId = session.business?.id;
  const customerId = String(body?.customerId || "").trim();
  if (!isValidUuid(customerId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Valid customerId is required." };
  }
  const amount = round2(body?.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Payment amount must be positive." };
  }
  const paymentMethod = String(body?.paymentMethod || "CASH").toUpperCase();
  if (!KHATA_PAYMENT_METHODS.includes(paymentMethod)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid payment method." };
  }

  const custData = await executeAdminGraphql(
    `query GetCustPay($id: UUID!) { customer(id: $id) { id businessId fullName phone communicationPreferencesJson } }`,
    { id: customerId }
  );
  const customer = custData?.customer;
  if (!customer || customer.businessId !== businessId) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Customer not found in this business." };
  }

  const snapshot = await getCustomerCreditSnapshot(businessId, customerId);
  const isAdvance = Boolean(body?.isAdvance) || amount > snapshot.outstandingBalance;
  const entryType = isAdvance && snapshot.outstandingBalance <= 0 ? "ADVANCE_PAYMENT" : "PAYMENT_RECEIVED";

  const out = await appendImmutableKhataEntry({
    businessId,
    branchId: body?.branchId || session.authorizedBranches?.[0]?.id || null,
    customerId,
    customerName: customer.fullName,
    actorUserId: session.user.id,
    entryType,
    direction: "CREDIT",
    amount,
    paymentMethod,
    referenceNumber: body?.referenceNumber || null,
    note: body?.note || (entryType === "ADVANCE_PAYMENT" ? "Advance payment received" : "Khata payment received"),
    idempotencyKey: body?.idempotencyKey || null,
    summary: `${entryType === "ADVANCE_PAYMENT" ? "Advance" : "Payment"} ₹${amount.toFixed(2)} via ${paymentMethod} (${customer.fullName})`,
  });
  if (!out.ok) return out;

  // Non-blocking WhatsApp payment confirmation via centralized messaging engine
  const settings = await getKhataSettings(businessId);
  if (settings.reminderSchedule?.sendOnPaymentReceived && customer.phone) {
    import("@/lib/messaging/engine")
      .then(({ dispatchNotificationEvent }) =>
        dispatchNotificationEvent({
          businessId,
          businessName: session.business?.name || null,
          eventKey: "PAYMENT_CONFIRMATION",
          recipientPhone: customer.phone,
          recipientName: customer.fullName,
          customerId: customer.id,
          customerConsentJson: customer.communicationPreferencesJson || null,
          variables: {
            amount: `₹${amount.toFixed(2)}`,
            paymentMethod,
            orderNumber: out.entry.receiptNumber,
          },
          referenceType: "KHATA_PAYMENT",
          referenceId: out.entry.id || customer.id,
          idempotencyKey: `khata-pay:${out.entry.receiptNumber}`,
          actorUserId: session.user.id,
        })
      )
      .catch(() => null);
  }

  return {
    ok: true,
    entry: out.entry,
    account: await getCustomerCreditSnapshot(businessId, customerId),
  };
}

export async function recordKhataAdjustment(session, body) {
  const businessId = session.business?.id;
  const customerId = String(body?.customerId || "").trim();
  const direction = String(body?.direction || "CREDIT").toUpperCase();
  const amount = round2(body?.amount);
  const note = String(body?.note || "").trim();
  if (!isValidUuid(customerId) || !["DEBIT", "CREDIT"].includes(direction) || amount <= 0 || note.length < 3) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Valid customerId, direction (DEBIT/CREDIT), positive amount, and reason note are required.",
    };
  }
  const custData = await executeAdminGraphql(
    `query GetCustAdj($id: UUID!) { customer(id: $id) { id businessId fullName } }`,
    { id: customerId }
  );
  const customer = custData?.customer;
  if (!customer || customer.businessId !== businessId) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Customer not found in this business." };
  }
  const entryType = direction === "DEBIT" ? "ADJUSTMENT_DEBIT" : "ADJUSTMENT_CREDIT";
  const out = await appendImmutableKhataEntry({
    businessId,
    branchId: body?.branchId || null,
    customerId,
    customerName: customer.fullName,
    actorUserId: session.user.id,
    entryType,
    direction,
    amount,
    note,
    idempotencyKey: body?.idempotencyKey || null,
    summary: `Manual ${direction} adjustment ₹${amount.toFixed(2)}: ${note}`,
  });
  if (!out.ok) return out;
  return { ok: true, entry: out.entry, account: await getCustomerCreditSnapshot(businessId, customerId) };
}

/**
 * Immutable reversal — never deletes completed financial transactions!
 */
export async function reverseKhataEntry(session, entryId, reason = "") {
  const businessId = session.business?.id;
  if (!isValidUuid(entryId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid entryId." };
  }
  const cleanReason = String(reason || "").trim();
  if (cleanReason.length < 3) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Provide a clear reason for reversing this transaction." };
  }
  const data = await executeAdminGraphql(
    `query GetKhataEntry($id: UUID!) {
      platformAuditLog(id: $id) { id action targetType targetId summary metadataJson }
    }`,
    { id: entryId }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== KHATA_TARGET_TYPE) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Ledger entry not found." };
  }
  const meta = parseJsonSafe(row.metadataJson, {});
  if (meta.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Not authorized to reverse this entry." };
  }
  if (row.action === "REVERSAL") {
    return { ok: false, status: 422, code: "INVALID_REVERSAL", message: "A reversal entry cannot itself be reversed." };
  }

  const oppositeDirection = meta.direction === "DEBIT" ? "CREDIT" : "DEBIT";
  const out = await appendImmutableKhataEntry({
    businessId,
    branchId: meta.branchId || null,
    customerId: row.targetId || meta.customerId,
    customerName: meta.customerName || "",
    actorUserId: session.user.id,
    entryType: "REVERSAL",
    direction: oppositeDirection,
    amount: meta.amount,
    reversesEntryId: entryId,
    note: `Reversal of ${meta.receiptNumber || entryId}: ${cleanReason}`,
    idempotencyKey: `reverse:${entryId}`,
    summary: `Reversal of ${meta.receiptNumber || row.action} • ₹${round2(meta.amount).toFixed(2)}`,
  });
  if (!out.ok) return out;
  return {
    ok: true,
    entry: out.entry,
    account: await getCustomerCreditSnapshot(businessId, row.targetId || meta.customerId),
  };
}

export async function getKhataOverview(businessId) {
  const [settings, entitlement, custData, accData, allEntries] = await Promise.all([
    getKhataSettings(businessId),
    checkKhataEntitlement(businessId),
    executeAdminGraphql(
      `query GetKhataCustomers($businessId: UUID!) {
        customers(where: { businessId: { eq: $businessId } }) {
          id fullName phone email isActive branchId
        }
      }`,
      { businessId }
    ),
    executeAdminGraphql(
      `query GetKhataAccounts {
        platformConfigs(where: { category: { eq: "KHATA_ACCOUNT" } }) { configKey valueJson }
      }`,
      {}
    ),
    listAllBusinessKhataEntries(businessId),
  ]);

  const accMap = new Map();
  for (const row of accData?.platformConfigs || []) {
    const val = parseJsonSafe(row.valueJson, null);
    if (val && val.businessId === businessId && val.customerId) {
      accMap.set(val.customerId, val);
    }
  }

  const entriesByCust = new Map();
  for (const e of allEntries) {
    if (!e.customerId) continue;
    if (!entriesByCust.has(e.customerId)) entriesByCust.set(e.customerId, []);
    entriesByCust.get(e.customerId).push(e);
  }

  let totalExposure = 0;
  let totalAdvance = 0;
  let totalOverdue = 0;
  let activeAccounts = 0;
  let overdueCount = 0;
  const agingTotals = { bucket0to30: 0, bucket31to60: 0, bucket61to90: 0, bucket90Plus: 0 };

  const customers = (custData?.customers || []).map((c) => {
    const acc = accMap.get(c.id) || null;
    const custEntries = entriesByCust.get(c.id) || [];
    const sum = computeCustomerLedgerSummary(custEntries);
    const isEnabled = acc ? Boolean(acc.isEnabled) : false;
    const creditLimit = acc ? round2(acc.creditLimit) : round2(settings.defaultCreditLimit);
    const dueDays = acc ? Number(acc.dueDays || settings.defaultDueDays) : settings.defaultDueDays;
    const availableCredit = round2(Math.max(0, creditLimit - sum.outstandingBalance + sum.advanceBalance));

    if (isEnabled) activeAccounts += 1;
    totalExposure = round2(totalExposure + sum.outstandingBalance);
    totalAdvance = round2(totalAdvance + sum.advanceBalance);
    totalOverdue = round2(totalOverdue + sum.overdueAmount);
    if (sum.isOverdue) overdueCount += 1;

    agingTotals.bucket0to30 = round2(agingTotals.bucket0to30 + sum.aging.bucket0to30);
    agingTotals.bucket31to60 = round2(agingTotals.bucket31to60 + sum.aging.bucket31to60);
    agingTotals.bucket61to90 = round2(agingTotals.bucket61to90 + sum.aging.bucket61to90);
    agingTotals.bucket90Plus = round2(agingTotals.bucket90Plus + sum.aging.bucket90Plus);

    return {
      customerId: c.id,
      fullName: c.fullName,
      phone: c.phone,
      email: c.email,
      isActive: c.isActive,
      hasAccount: Boolean(acc),
      isEnabled,
      creditLimit,
      dueDays,
      availableCredit,
      entryCount: custEntries.length,
      ...sum,
    };
  });

  customers.sort((a, b) => b.outstandingBalance - a.outstandingBalance || a.fullName.localeCompare(b.fullName));

  return {
    settings,
    entitlement,
    stats: {
      totalExposure,
      totalAdvance,
      totalOverdue,
      activeAccounts,
      overdueCount,
      totalEntries: allEntries.length,
      aging: agingTotals,
    },
    customers,
    recentEntries: [...allEntries].reverse().slice(0, 40),
  };
}

/**
 * Privacy-safe Super Admin overview: aggregates only — never exposes private customer names/phones!
 */
export async function getSuperAdminKhataOverview() {
  const [bizData, accData, allEntries] = await Promise.all([
    executeAdminGraphql(
      `query GetBusinessesForKhataAdmin {
        businesses { id name status }
        businessSubscriptions { businessId planCode status createdAt }
      }`,
      {}
    ),
    executeAdminGraphql(
      `query GetAllKhataAccConfigs {
        platformConfigs(where: { category: { eq: "KHATA_ACCOUNT" } }) { valueJson }
      }`,
      {}
    ),
    listAllBusinessKhataEntries(null),
  ]);

  const accountsByBiz = new Map();
  for (const row of accData?.platformConfigs || []) {
    const val = parseJsonSafe(row.valueJson, null);
    if (!val?.businessId) continue;
    const prev = accountsByBiz.get(val.businessId) || { total: 0, enabled: 0 };
    prev.total += 1;
    if (val.isEnabled) prev.enabled += 1;
    accountsByBiz.set(val.businessId, prev);
  }

  const latestSub = new Map();
  for (const s of [...(bizData?.businessSubscriptions || [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  )) {
    if (!latestSub.has(s.businessId)) latestSub.set(s.businessId, s);
  }

  const volumeByBiz = new Map();
  for (const e of allEntries) {
    if (!e.businessId) continue;
    const cur = volumeByBiz.get(e.businessId) || { entries: 0, debitVolume: 0, creditVolume: 0 };
    cur.entries += 1;
    if (e.direction === "DEBIT") cur.debitVolume = round2(cur.debitVolume + e.amount);
    else cur.creditVolume = round2(cur.creditVolume + e.amount);
    volumeByBiz.set(e.businessId, cur);
  }

  const businesses = (bizData?.businesses || [])
    .filter((b) => b.status !== "ARCHIVED")
    .map((b) => {
      const acc = accountsByBiz.get(b.id) || { total: 0, enabled: 0 };
      const vol = volumeByBiz.get(b.id) || { entries: 0, debitVolume: 0, creditVolume: 0 };
      const sub = latestSub.get(b.id);
      return {
        businessId: b.id,
        businessName: b.name,
        planCode: sub?.planCode || "FREE",
        totalAccounts: acc.total,
        enabledAccounts: acc.enabled,
        ledgerEntries: vol.entries,
        debitVolume: vol.debitVolume,
        creditVolume: vol.creditVolume,
      };
    });

  return {
    totals: {
      activeBusinesses: businesses.filter((b) => b.enabledAccounts > 0 || b.ledgerEntries > 0).length,
      totalAccounts: businesses.reduce((s, b) => s + b.totalAccounts, 0),
      enabledAccounts: businesses.reduce((s, b) => s + b.enabledAccounts, 0),
      totalEntries: allEntries.length,
      totalCreditIssued: round2(businesses.reduce((s, b) => s + b.debitVolume, 0)),
      totalCollected: round2(businesses.reduce((s, b) => s + b.creditVolume, 0)),
    },
    businesses,
  };
}

export async function runKhataReminderScan(session) {
  const businessId = session.business?.id;
  const overview = await getKhataOverview(businessId);
  const { sendCreditPaymentReminder } = await import("@/lib/messaging/engine");

  const dueSoonDays = Number(overview.settings.reminderSchedule?.daysBeforeDue || 3);
  const nowMs = Date.now();
  const soonMs = nowMs + dueSoonDays * 86_400_000;

  const targets = overview.customers.filter((c) => {
    if (c.outstandingBalance <= 0) return false;
    if (c.isOverdue) return true;
    if (c.nextDueDate) {
      const dMs = new Date(c.nextDueDate).getTime();
      return Number.isFinite(dMs) && dMs <= soonMs;
    }
    return false;
  });

  const results = [];
  for (const c of targets) {
    const out = await sendCreditPaymentReminder(session, {
      customerId: c.customerId,
      dueAmount: c.outstandingBalance,
      dueDate: c.nextDueDate ? new Date(c.nextDueDate).toLocaleDateString("en-IN") : "Overdue",
      note: c.isOverdue ? "Payment is overdue." : "Upcoming due date reminder.",
    });
    results.push({ customerId: c.customerId, fullName: c.fullName, ok: out.ok, results: out.results || [] });
  }

  return { ok: true, checkedCount: overview.customers.length, triggeredCount: results.length, items: results };
}
