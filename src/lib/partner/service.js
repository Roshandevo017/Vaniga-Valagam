import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/messaging/crypto";

const GLOBAL_POLICY_KEY = "PARTNER_GLOBAL_POLICY";
const partnerKey = (id) => `PARTNER_ACC:${id}`;
const partnerCodeKey = (code) => `PARTNER_CODE:${String(code || "").toUpperCase()}`;

export const REFERRAL_TARGET_TYPE = "PARTNER_REFERRAL";
export const COMMISSION_TARGET_TYPE = "PARTNER_COMMISSION";
export const PAYOUT_TARGET_TYPE = "PARTNER_PAYOUT";

function round2(n) {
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

export function defaultPartnerPolicy() {
  return {
    enabled: true,
    commissionType: "PERCENTAGE", // PERCENTAGE | FIXED
    commissionValue: 15,
    commissionMode: "RECURRING", // ONE_TIME | RECURRING
    minPayoutAmount: 500,
    coolingPeriodDays: 7,
  };
}

export async function getPartnerPolicy() {
  const defaults = defaultPartnerPolicy();
  const rec = await getPlatformConfigRecord(GLOBAL_POLICY_KEY, defaults);
  return { ...defaults, ...(rec.value || {}) };
}

export async function updatePartnerPolicy(session, body) {
  const current = await getPartnerPolicy();
  const next = {
    enabled: body?.enabled !== undefined ? Boolean(body.enabled) : current.enabled,
    commissionType: ["PERCENTAGE", "FIXED"].includes(String(body?.commissionType || "").toUpperCase())
      ? String(body.commissionType).toUpperCase()
      : current.commissionType,
    commissionValue: Math.max(0, round2(body?.commissionValue ?? current.commissionValue)),
    commissionMode: ["ONE_TIME", "RECURRING"].includes(String(body?.commissionMode || "").toUpperCase())
      ? String(body.commissionMode).toUpperCase()
      : current.commissionMode,
    minPayoutAmount: Math.max(100, round2(body?.minPayoutAmount ?? current.minPayoutAmount)),
    coolingPeriodDays: Math.max(0, Math.min(90, Math.floor(Number(body?.coolingPeriodDays ?? current.coolingPeriodDays)))),
  };
  await upsertPlatformConfigRecord({
    configKey: GLOBAL_POLICY_KEY,
    category: "PARTNER_POLICY",
    value: next,
    updatedByUserId: session.user.id,
  });
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "PARTNER_POLICY_UPDATED",
    targetType: "PLATFORM_CONFIG",
    summary: `Updated partner commission policy (${next.commissionValue}${next.commissionType === "PERCENTAGE" ? "%" : " INR"} ${next.commissionMode})`,
  });
  return { ok: true, policy: next };
}

function generatePartnerCode() {
  return `VVPART-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function maskPartnerBank(partner) {
  if (!partner) return partner;
  const rawAcc = decryptSecret(partner.bankDetails?.accountNumberEnc || "");
  return {
    ...partner,
    bankDetails: partner.bankDetails
      ? {
          accountHolderName: partner.bankDetails.accountHolderName || "",
          bankName: partner.bankDetails.bankName || "",
          ifscCode: partner.bankDetails.ifscCode || "",
          upiId: partner.bankDetails.upiId || "",
          accountNumberMasked: maskSecret(rawAcc),
          hasBankDetails: Boolean(rawAcc || partner.bankDetails.upiId),
        }
      : { hasBankDetails: false },
  };
}

export async function registerPartnerAccount(userSession, body) {
  const userId = userSession?.user?.id;
  if (!isValidUuid(userId)) {
    return { ok: false, status: 401, message: "Sign in to register as a partner." };
  }
  const existing = await findPartnerByUserId(userId);
  if (existing) {
    return { ok: false, status: 409, message: "A partner account already exists for your user." };
  }
  const accountType = String(body?.accountType || "INDIVIDUAL").toUpperCase() === "AGENCY" ? "AGENCY" : "INDIVIDUAL";
  const displayName = String(body?.displayName || userSession.user.fullName || "").trim().slice(0, 120);
  const email = String(body?.email || userSession.user.email || "").trim().toLowerCase().slice(0, 180);
  const phone = String(body?.phone || "").trim().slice(0, 30);
  if (!displayName || !email) {
    return { ok: false, status: 422, message: "Name and email are required." };
  }

  const id = crypto.randomUUID();
  const referralCode = generatePartnerCode();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:8080";
  const referralLink = `${appUrl}/register?ref=${referralCode}`;

  const partner = {
    id,
    userId,
    accountType,
    displayName,
    companyName: String(body?.companyName || displayName).trim().slice(0, 140),
    email,
    phone,
    gstin: String(body?.gstin || "").trim().toUpperCase().slice(0, 20),
    panNumber: String(body?.panNumber || "").trim().toUpperCase().slice(0, 20),
    referralCode,
    referralLink,
    status: "PENDING", // Requires Super Admin approval
    bankDetails: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await Promise.all([
    upsertPlatformConfigRecord({ configKey: partnerKey(id), category: "PARTNER_ACCOUNT", value: partner, updatedByUserId: userId }),
    upsertPlatformConfigRecord({ configKey: partnerCodeKey(referralCode), category: "PARTNER_CODE", value: { partnerId: id, code: referralCode }, updatedByUserId: userId }),
  ]);

  await recordPlatformAudit({
    actorUserId: userId,
    action: "PARTNER_REGISTERED",
    targetType: "PARTNER_ACCOUNT",
    targetId: id,
    summary: `Partner registered: ${displayName} (${accountType}, code ${referralCode})`,
  });

  return { ok: true, partner: maskPartnerBank(partner) };
}

export async function listAllPartners({ includeSecrets = false } = {}) {
  const data = await executeAdminGraphql(
    `query ListPartners { platformConfigs(where: { category: { eq: "PARTNER_ACCOUNT" } }) { valueJson } }`,
    {}
  );
  return (data?.platformConfigs || [])
    .map((r) => parseJsonSafe(r.valueJson, null))
    .filter(Boolean)
    .map((p) => (includeSecrets ? p : maskPartnerBank(p)))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export async function findPartnerByUserId(userId) {
  const all = await listAllPartners({ includeSecrets: true });
  return all.find((p) => p.userId === userId) || null;
}

export async function updatePartnerStatus(adminSession, partnerId, status) {
  if (!isValidUuid(partnerId)) return { ok: false, status: 422, message: "Invalid partnerId." };
  const nextStatus = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"].includes(String(status || "").toUpperCase())
    ? String(status).toUpperCase()
    : null;
  if (!nextStatus) return { ok: false, status: 422, message: "Invalid status." };

  const rec = await getPlatformConfigRecord(partnerKey(partnerId), null);
  if (!rec.exists || !rec.value) return { ok: false, status: 404, message: "Partner not found." };
  const updated = { ...rec.value, status: nextStatus, updatedAt: new Date().toISOString() };
  await upsertPlatformConfigRecord({
    configKey: partnerKey(partnerId),
    category: "PARTNER_ACCOUNT",
    value: updated,
    updatedByUserId: adminSession.user.id,
  });
  await recordPlatformAudit({
    actorUserId: adminSession.user.id,
    action: "PARTNER_STATUS_UPDATED",
    targetType: "PARTNER_ACCOUNT",
    targetId: partnerId,
    summary: `Partner ${updated.displayName} set to ${nextStatus}`,
  });
  return { ok: true, partner: maskPartnerBank(updated) };
}

export async function updatePartnerBankDetails(userSession, body) {
  const partner = await findPartnerByUserId(userSession.user.id);
  if (!partner) return { ok: false, status: 404, message: "Partner account not found." };

  const accountNumber = String(body?.accountNumber || "").trim();
  const bankDetails = {
    accountHolderName: String(body?.accountHolderName || partner.displayName).trim().slice(0, 120),
    bankName: String(body?.bankName || "").trim().slice(0, 100),
    ifscCode: String(body?.ifscCode || "").trim().toUpperCase().slice(0, 20),
    upiId: String(body?.upiId || "").trim().slice(0, 80),
    accountNumberEnc: accountNumber
      ? encryptSecret(accountNumber)
      : partner.bankDetails?.accountNumberEnc || "",
  };
  const updated = { ...partner, bankDetails, updatedAt: new Date().toISOString() };
  await upsertPlatformConfigRecord({
    configKey: partnerKey(partner.id),
    category: "PARTNER_ACCOUNT",
    value: updated,
    updatedByUserId: userSession.user.id,
  });
  return { ok: true, partner: maskPartnerBank(updated) };
}

async function listLogs(targetType) {
  const data = await executeAdminGraphql(
    `query ListPartnerLogs($targetType: String!) {
      platformAuditLogs(where: { targetType: { eq: $targetType } }, orderBy: [{ createdAt: DESC }], limit: 500) {
        id actorUserId action targetId reason result summary metadataJson createdAt
      }
    }`,
    { targetType }
  );
  return (data?.platformAuditLogs || []).map((r) => ({
    id: r.id,
    partnerId: r.targetId,
    reason: r.reason,
    status: r.result,
    summary: r.summary,
    createdAt: r.createdAt,
    ...parseJsonSafe(r.metadataJson, {}),
  }));
}

/**
 * Attributes a registered business to a partner referral code with anti-self-referral & dedupe.
 */
export async function attributeBusinessReferral({ referralCode, businessId, businessName, ownerUserId = null, ownerEmail = "" }) {
  if (!referralCode || !isValidUuid(businessId)) {
    return { ok: false, status: 422, message: "Valid referralCode and businessId required." };
  }
  const codeRec = await getPlatformConfigRecord(partnerCodeKey(referralCode), null);
  if (!codeRec.exists || !codeRec.value?.partnerId) {
    return { ok: false, status: 404, message: "Invalid partner referral code." };
  }
  const partnerRec = await getPlatformConfigRecord(partnerKey(codeRec.value.partnerId), null);
  const partner = partnerRec.value;
  if (!partner || partner.status !== "APPROVED") {
    return { ok: false, status: 403, message: "Partner account is not approved." };
  }
  if (
    (ownerUserId && partner.userId === ownerUserId) ||
    (ownerEmail && partner.email.toLowerCase() === ownerEmail.toLowerCase())
  ) {
    return { ok: false, status: 422, message: "Self-referral is not permitted." };
  }

  const idem = `biz-ref:${businessId}`;
  const existing = await executeAdminGraphql(
    `query CheckDupPartnerRef($reason: String!) {
      platformAuditLogs(where: { _and: [{ targetType: { eq: "PARTNER_REFERRAL" } }, { reason: { eq: $reason } }] }, limit: 1) { id }
    }`,
    { reason: idem }
  );
  if (existing?.platformAuditLogs?.length > 0) {
    return { ok: false, status: 409, message: "This business is already attributed to a partner." };
  }

  await executeAdminGraphql(
    `mutation InsertPartnerRef($targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        action: "BUSINESS_REFERRED", targetType: "PARTNER_REFERRAL",
        targetId: $targetId, reason: $reason, result: "ATTRIBUTED",
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      targetId: partner.id,
      reason: idem,
      summary: `Referred business: ${businessName || businessId}`,
      metadataJson: JSON.stringify({ businessId, businessName, referralCode: partner.referralCode }),
    }
  );
  return { ok: true, partnerId: partner.id };
}

/**
 * Computes idempotent pending commissions from real verified SubscriptionPayment records.
 */
export async function syncCommissionsFromPayments(adminSession) {
  const [policy, referrals, existingComms, payData] = await Promise.all([
    getPartnerPolicy(),
    listLogs(REFERRAL_TARGET_TYPE),
    listLogs(COMMISSION_TARGET_TYPE),
    executeAdminGraphql(
      `query GetVerifiedSubPayments {
        subscriptionPayments(where: { status: { eq: "VERIFIED" } }) {
          id businessId planCode amount currency verifiedAt createdAt
        }
      }`,
      {}
    ),
  ]);

  const refByBiz = new Map(referrals.map((r) => [r.businessId, r]));
  const existingPayIds = new Set(existingComms.map((c) => c.paymentId));
  let createdCount = 0;

  for (const pay of payData?.subscriptionPayments || []) {
    const ref = refByBiz.get(pay.businessId);
    if (!ref || existingPayIds.has(pay.id) || Number(pay.amount || 0) <= 0) continue;

    if (policy.commissionMode === "ONE_TIME") {
      const priorForBiz = existingComms.some((c) => c.businessId === pay.businessId && c.partnerId === ref.partnerId);
      if (priorForBiz) continue;
    }

    const commissionAmount =
      policy.commissionType === "FIXED"
        ? round2(policy.commissionValue)
        : round2(Number(pay.amount) * (policy.commissionValue / 100));

    await executeAdminGraphql(
      `mutation InsertPartnerComm($actorUserId: UUID, $targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
        platformAuditLog_insert(data: {
          actorUserId: $actorUserId, action: "COMMISSION_ACCRUED", targetType: "PARTNER_COMMISSION",
          targetId: $targetId, reason: $reason, result: "PENDING",
          summary: $summary, metadataJson: $metadataJson
        })
      }`,
      {
        actorUserId: adminSession?.user?.id || null,
        targetId: ref.partnerId,
        reason: `comm:${pay.id}`,
        summary: `Commission ₹${commissionAmount.toFixed(2)} on ${pay.planCode} payment`,
        metadataJson: JSON.stringify({
          paymentId: pay.id,
          businessId: pay.businessId,
          planCode: pay.planCode,
          paymentAmount: Number(pay.amount),
          commissionAmount,
          mode: policy.commissionMode,
        }),
      }
    );
    createdCount += 1;
  }

  return { ok: true, createdCount };
}

export async function requestPartnerPayout(userSession, amount) {
  const partner = await findPartnerByUserId(userSession.user.id);
  if (!partner || partner.status !== "APPROVED") {
    return { ok: false, status: 403, message: "Only approved partners can request payouts." };
  }
  const masked = maskPartnerBank(partner);
  if (!masked.bankDetails?.hasBankDetails) {
    return { ok: false, status: 422, message: "Add your bank account or UPI details before requesting a payout." };
  }
  const policy = await getPartnerPolicy();
  const dashboard = await getPartnerDashboard(userSession.user.id);
  const reqAmt = round2(amount);
  if (reqAmt < policy.minPayoutAmount) {
    return { ok: false, status: 422, message: `Minimum payout request amount is ₹${policy.minPayoutAmount}.` };
  }
  if (reqAmt > dashboard.stats.availableForPayout) {
    return { ok: false, status: 422, message: `Available approved balance is ₹${dashboard.stats.availableForPayout.toFixed(2)}.` };
  }

  await executeAdminGraphql(
    `mutation InsertPayoutReq($actorUserId: UUID!, $targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        actorUserId: $actorUserId, action: "PAYOUT_REQUEST", targetType: "PARTNER_PAYOUT",
        targetId: $targetId, reason: $reason, result: "PENDING",
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      actorUserId: userSession.user.id,
      targetId: partner.id,
      reason: `payout:${Date.now()}`,
      summary: `Payout request ₹${reqAmt.toFixed(2)} by ${partner.displayName}`,
      metadataJson: JSON.stringify({ amount: reqAmt, partnerName: partner.displayName }),
    }
  );
  return { ok: true };
}

export async function decideCommissionOrPayout(adminSession, { id, targetType, status, paymentReference = null }) {
  if (!isValidUuid(id)) return { ok: false, status: 422, message: "Invalid ID." };
  const nextStatus = String(status || "").toUpperCase();
  if (targetType === PAYOUT_TARGET_TYPE && nextStatus === "PAID" && !String(paymentReference || "").trim()) {
    return {
      ok: false,
      status: 422,
      message: "A real bank/UPI payment reference number is required to mark a payout as PAID (no fake payouts).",
    };
  }
  const data = await executeAdminGraphql(
    `query GetPItem($id: UUID!) { platformAuditLog(id: $id) { id targetType metadataJson } }`,
    { id }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== targetType) return { ok: false, status: 404, message: "Record not found." };
  const m = parseJsonSafe(row.metadataJson, {});
  await executeAdminGraphql(
    `mutation UpdPItem($id: UUID!, $result: String!, $metadataJson: String!) {
      platformAuditLog_update(id: $id, data: { result: $result, metadataJson: $metadataJson })
    }`,
    {
      id,
      result: nextStatus,
      metadataJson: JSON.stringify({
        ...m,
        paymentReference: paymentReference ? String(paymentReference).trim().slice(0, 100) : m.paymentReference || null,
        decidedByUserId: adminSession.user.id,
        decidedAt: new Date().toISOString(),
      }),
    }
  );
  return { ok: true, status: nextStatus };
}

export async function getPartnerDashboard(userId) {
  const [partner, policy, referrals, commissions, payouts] = await Promise.all([
    findPartnerByUserId(userId),
    getPartnerPolicy(),
    listLogs(REFERRAL_TARGET_TYPE),
    listLogs(COMMISSION_TARGET_TYPE),
    listLogs(PAYOUT_TARGET_TYPE),
  ]);
  if (!partner) return { registered: false, policy, partner: null };

  const myRefs = referrals.filter((r) => r.partnerId === partner.id);
  const myComms = commissions.filter((c) => c.partnerId === partner.id);
  const myPayouts = payouts.filter((p) => p.partnerId === partner.id);

  const pendingCommission = round2(myComms.filter((c) => c.status === "PENDING").reduce((s, c) => s + Number(c.commissionAmount || 0), 0));
  const approvedCommission = round2(myComms.filter((c) => c.status === "APPROVED").reduce((s, c) => s + Number(c.commissionAmount || 0), 0));
  const paidOutTotal = round2(myPayouts.filter((p) => p.status === "PAID").reduce((s, p) => s + Number(p.amount || 0), 0));
  const pendingPayouts = round2(myPayouts.filter((p) => p.status === "PENDING").reduce((s, p) => s + Number(p.amount || 0), 0));

  return {
    registered: true,
    policy,
    partner: maskPartnerBank(partner),
    stats: {
      totalReferrals: myRefs.length,
      pendingCommission,
      approvedCommission,
      paidOutTotal,
      pendingPayouts,
      availableForPayout: round2(Math.max(0, approvedCommission - paidOutTotal - pendingPayouts)),
    },
    referrals: myRefs,
    commissions: myComms,
    payouts: myPayouts,
  };
}

export async function getSuperAdminPartnersOverview() {
  const [policy, partners, referrals, commissions, payouts] = await Promise.all([
    getPartnerPolicy(),
    listAllPartners({ includeSecrets: false }),
    listLogs(REFERRAL_TARGET_TYPE),
    listLogs(COMMISSION_TARGET_TYPE),
    listLogs(PAYOUT_TARGET_TYPE),
  ]);
  return {
    policy,
    totals: {
      totalPartners: partners.length,
      approvedPartners: partners.filter((p) => p.status === "APPROVED").length,
      pendingPartners: partners.filter((p) => p.status === "PENDING").length,
      totalReferrals: referrals.length,
      pendingCommissions: round2(commissions.filter((c) => c.status === "PENDING").reduce((s, c) => s + Number(c.commissionAmount || 0), 0)),
      pendingPayouts: round2(payouts.filter((p) => p.status === "PENDING").reduce((s, p) => s + Number(p.amount || 0), 0)),
    },
    partners,
    commissions: commissions.slice(0, 50),
    payouts: payouts.slice(0, 50),
  };
}
