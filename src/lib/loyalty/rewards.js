import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { recordPlatformAudit } from "@/lib/admin/service";
import { isValidUuid } from "@/lib/branch/service";

export const REWARDS_FEATURE_KEY = "LOYALTY_WALLET_SUITE";
export const WALLET_TARGET_TYPE = "WALLET_LEDGER";
export const GIFT_CARD_TARGET_TYPE = "GIFT_CARD_TX";
export const REFERRAL_TARGET_TYPE = "REFERRAL_EVENT";

const globalForRewards = globalThis;
if (!globalForRewards.__vvRewardsLocks) {
  globalForRewards.__vvRewardsLocks = new Map();
}
const locks = globalForRewards.__vvRewardsLocks;

async function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((r) => {
    release = r;
  });
  const chained = prev.then(() => current);
  locks.set(key, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (locks.get(key) === chained) locks.delete(key);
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

function extConfigKey(businessId) {
  return `LOYALTY_EXT_CONFIG:${businessId}`;
}

function giftCardKey(code) {
  return `GIFT_CARD:${String(code || "").trim().toUpperCase()}`;
}

function referralCodeKey(code) {
  return `REF_CODE:${String(code || "").trim().toUpperCase()}`;
}

export function defaultExtendedLoyaltyConfig() {
  return {
    pointsExpiryDays: 365,
    tiers: [
      { code: "BRONZE", name: "Bronze", minSpent: 0, earnMultiplier: 1.0, validityDays: 365, benefits: "Standard reward points earning." },
      { code: "SILVER", name: "Silver", minSpent: 5000, earnMultiplier: 1.25, validityDays: 365, benefits: "1.25x points earning + priority offers." },
      { code: "GOLD", name: "Gold", minSpent: 20000, earnMultiplier: 1.5, validityDays: 365, benefits: "1.5x points earning + exclusive member deals." },
      { code: "PLATINUM", name: "Platinum", minSpent: 50000, earnMultiplier: 2.0, validityDays: 365, benefits: "2x points earning + VIP benefits." },
    ],
    wallet: {
      enabled: true,
      allowRefundToWallet: true,
      maxPromoUsagePercent: 50,
      minOrderForPromo: 100,
      promoExpiryDays: 90,
    },
    giftCards: {
      enabled: true,
      defaultExpiryDays: 365,
    },
    referral: {
      enabled: true,
      referrerRewardType: "WALLET_PROMO", // WALLET_PROMO | POINTS
      referrerRewardValue: 100,
      refereeRewardType: "WALLET_PROMO",
      refereeRewardValue: 50,
      maxReferralsPerCustomer: 25,
    },
  };
}

export async function getExtendedLoyaltyConfig(businessId) {
  const defaults = defaultExtendedLoyaltyConfig();
  if (!isValidUuid(businessId)) return defaults;
  const rec = await getPlatformConfigRecord(extConfigKey(businessId), defaults);
  const v = rec.value || {};
  return {
    pointsExpiryDays: Number(v.pointsExpiryDays ?? defaults.pointsExpiryDays),
    tiers: Array.isArray(v.tiers) && v.tiers.length > 0 ? v.tiers : defaults.tiers,
    wallet: { ...defaults.wallet, ...(v.wallet || {}) },
    giftCards: { ...defaults.giftCards, ...(v.giftCards || {}) },
    referral: { ...defaults.referral, ...(v.referral || {}) },
  };
}

export async function updateExtendedLoyaltyConfig(session, body) {
  const businessId = session.business?.id;
  if (!isValidUuid(businessId)) {
    return { ok: false, status: 403, message: "Active business context required." };
  }
  const current = await getExtendedLoyaltyConfig(businessId);
  const tiers = Array.isArray(body?.tiers)
    ? body.tiers
        .map((t) => ({
          code: String(t.code || "").trim().toUpperCase().slice(0, 20),
          name: String(t.name || t.code || "").trim().slice(0, 40),
          minSpent: Math.max(0, round2(t.minSpent)),
          earnMultiplier: Math.max(0.5, Math.min(10, round2(t.earnMultiplier || 1))),
          validityDays: Math.max(30, Math.min(3650, Math.floor(Number(t.validityDays || 365)))),
          benefits: String(t.benefits || "").trim().slice(0, 200),
        }))
        .filter((t) => t.code)
        .sort((a, b) => a.minSpent - b.minSpent)
    : current.tiers;

  const next = {
    pointsExpiryDays: Math.max(0, Math.min(3650, Math.floor(Number(body?.pointsExpiryDays ?? current.pointsExpiryDays)))),
    tiers,
    wallet: {
      ...current.wallet,
      ...(body?.wallet || {}),
      maxPromoUsagePercent: Math.max(0, Math.min(100, Number(body?.wallet?.maxPromoUsagePercent ?? current.wallet.maxPromoUsagePercent))),
    },
    giftCards: {
      ...current.giftCards,
      ...(body?.giftCards || {}),
    },
    referral: {
      ...current.referral,
      ...(body?.referral || {}),
      referrerRewardValue: Math.max(0, round2(body?.referral?.referrerRewardValue ?? current.referral.referrerRewardValue)),
      refereeRewardValue: Math.max(0, round2(body?.referral?.refereeRewardValue ?? current.referral.refereeRewardValue)),
    },
  };

  await upsertPlatformConfigRecord({
    configKey: extConfigKey(businessId),
    category: "LOYALTY_EXT",
    value: next,
    updatedByUserId: session.user.id,
  });

  return { ok: true, config: next };
}

export async function checkRewardsEntitlement(businessId) {
  let planCode = "FREE";
  try {
    const data = await executeAdminGraphql(
      `query GetPlanForRewards($businessId: UUID!) {
        businessSubscriptions(where: { businessId: { eq: $businessId } }) { planCode status createdAt }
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
  const allowed = await isPlatformFeatureEnabledForBusiness(businessId, planCode, REWARDS_FEATURE_KEY);
  return { allowed, planCode, featureKey: REWARDS_FEATURE_KEY };
}

// ---------------------------------------------------------------------------
// 1. Membership Tier Evaluation & Points Reversal
// ---------------------------------------------------------------------------

export function resolveTierForSpend(totalSpent, tiers = []) {
  const sorted = [...tiers].sort((a, b) => Number(a.minSpent) - Number(b.minSpent));
  let matched = sorted[0] || { code: "BRONZE", name: "Bronze", earnMultiplier: 1 };
  for (const t of sorted) {
    if (Number(totalSpent || 0) >= Number(t.minSpent || 0)) matched = t;
  }
  return matched;
}

export async function syncCustomerMembershipTier(businessId, customerId) {
  const [cfg, custData] = await Promise.all([
    getExtendedLoyaltyConfig(businessId),
    executeAdminGraphql(
      `query GetCustTier($id: UUID!) { customer(id: $id) { id businessId totalSpent loyaltyTier } }`,
      { id: customerId }
    ),
  ]);
  const cust = custData?.customer;
  if (!cust || cust.businessId !== businessId) return null;
  const nextTier = resolveTierForSpend(cust.totalSpent, cfg.tiers);
  if (nextTier.code !== cust.loyaltyTier) {
    await executeAdminGraphql(
      `mutation UpdateCustTier($id: UUID!, $tier: String!, $updatedAt: Timestamp!) {
        customer_update(id: $id, data: { loyaltyTier: $tier, updatedAt: $updatedAt })
      }`,
      { id: customerId, tier: nextTier.code, updatedAt: new Date().toISOString() }
    );
  }
  return { previousTier: cust.loyaltyTier, currentTier: nextTier.code, tier: nextTier };
}

export async function reverseSaleLoyaltyPoints({
  businessId,
  customerId,
  saleOrderId,
  refundRatio = 1,
  actorUserId = null,
  reason = "Sales return points reversal",
}) {
  if (!isValidUuid(businessId) || !isValidUuid(customerId) || !isValidUuid(saleOrderId)) {
    return { ok: false, reversedPoints: 0 };
  }
  const data = await executeAdminGraphql(
    `query GetLoyaltyTxForReversal($businessId: UUID!, $customerId: UUID!, $saleOrderId: UUID!) {
      customer(id: $customerId) { id businessId loyaltyPoints }
      loyaltyTransactions(where: { _and: [{ businessId: { eq: $businessId } }, { saleOrderId: { eq: $saleOrderId } }] }) {
        id type points
      }
    }`,
    { businessId, customerId, saleOrderId }
  ).catch(() => null);

  if (!data?.customer || data.customer.businessId !== businessId) return { ok: false, reversedPoints: 0 };
  const earnedTotal = (data.loyaltyTransactions || [])
    .filter((t) => t.type === "EARN")
    .reduce((s, t) => s + Number(t.points || 0), 0);
  const alreadyReversed = (data.loyaltyTransactions || [])
    .filter((t) => t.type === "REVERSE")
    .reduce((s, t) => s + Math.abs(Number(t.points || 0)), 0);

  const toReverse = Math.max(
    0,
    Math.min(
      Number(data.customer.loyaltyPoints || 0),
      Math.round(earnedTotal * Math.min(1, Math.max(0, refundRatio))) - alreadyReversed
    )
  );
  if (toReverse <= 0) return { ok: true, reversedPoints: 0 };

  const nextBalance = Math.max(0, Number(data.customer.loyaltyPoints || 0) - toReverse);
  await executeAdminGraphql(
    `mutation ReverseLoyaltyPts(
      $businessId: UUID!, $customerId: UUID!, $saleOrderId: UUID, $actorUserId: UUID,
      $points: Int!, $balanceAfter: Int!, $description: String!, $updatedAt: Timestamp!
    ) {
      loyaltyTransaction_insert(data: {
        businessId: $businessId, customerId: $customerId, saleOrderId: $saleOrderId,
        actorUserId: $actorUserId, type: "REVERSE", points: $points,
        balanceAfter: $balanceAfter, description: $description
      })
      customer_update(id: $customerId, data: { loyaltyPoints: $balanceAfter, updatedAt: $updatedAt })
    }`,
    {
      businessId,
      customerId,
      saleOrderId,
      actorUserId: isValidUuid(actorUserId) ? actorUserId : null,
      points: -toReverse,
      balanceAfter: nextBalance,
      description: String(reason).slice(0, 255),
      updatedAt: new Date().toISOString(),
    }
  );
  return { ok: true, reversedPoints: toReverse, balanceAfter: nextBalance };
}

// ---------------------------------------------------------------------------
// 2. Customer Wallet (Separate Monetary vs Promotional Accounting)
// ---------------------------------------------------------------------------

export async function getCustomerWalletEntries(businessId, customerId) {
  const data = await executeAdminGraphql(
    `query GetWalletEntries($customerId: UUID!) {
      platformAuditLogs(
        where: { _and: [{ targetType: { eq: "WALLET_LEDGER" } }, { targetId: { eq: $customerId } }] }
        orderBy: [{ createdAt: ASC }]
        limit: 1000
      ) {
        id actorUserId action targetId reason summary metadataJson createdAt
      }
    }`,
    { customerId }
  );
  return (data?.platformAuditLogs || [])
    .map((r) => {
      const m = parseJsonSafe(r.metadataJson, {});
      return {
        id: r.id,
        businessId: m.businessId || null,
        customerId: r.targetId,
        direction: m.direction || "CREDIT",
        creditKind: m.creditKind || "MONETARY", // MONETARY | PROMOTIONAL
        source: r.action || m.source || "ADJUSTMENT",
        amount: round2(m.amount),
        monetaryBalanceAfter: round2(m.monetaryBalanceAfter),
        promoBalanceAfter: round2(m.promoBalanceAfter),
        referenceId: m.referenceId || null,
        expiresAt: m.expiresAt || null,
        note: m.note || "",
        createdAt: r.createdAt,
      };
    })
    .filter((e) => e.businessId === businessId);
}

export function computeWalletBalances(entries = [], nowDate = new Date()) {
  let monetaryBalance = 0;
  let promoBalance = 0;
  const nowMs = nowDate.getTime();
  for (const e of entries) {
    const expired = e.direction === "CREDIT" && e.creditKind === "PROMOTIONAL" && e.expiresAt && new Date(e.expiresAt).getTime() <= nowMs;
    if (expired) continue;
    const delta = e.direction === "CREDIT" ? round2(e.amount) : -round2(e.amount);
    if (e.creditKind === "PROMOTIONAL") promoBalance = round2(Math.max(0, promoBalance + delta));
    else monetaryBalance = round2(Math.max(0, monetaryBalance + delta));
  }
  return {
    monetaryBalance,
    promoBalance,
    totalBalance: round2(monetaryBalance + promoBalance),
  };
}

export async function postWalletTransaction({
  businessId,
  customerId,
  direction = "CREDIT",
  creditKind = "MONETARY",
  source = "MANUAL",
  amount,
  referenceId = null,
  expiresAt = null,
  note = "",
  actorUserId = null,
  idempotencyKey = null,
}) {
  const absAmt = round2(Number(amount));
  if (!isValidUuid(businessId) || !isValidUuid(customerId) || !["number", "string"].includes(typeof amount) || !Number.isFinite(absAmt) || absAmt <= 0) {
    return { ok: false, status: 422, message: "Valid business, customer, and positive amount are required." };
  }
  const owner = await executeAdminGraphql(
    `query WalletCustomer($id: UUID!) { customer(id: $id) { businessId } }`,
    { id: customerId }
  );
  if (owner?.customer?.businessId !== businessId) {
    return { ok: false, status: 404, message: "Customer not found." };
  }
  const dir = direction === "DEBIT" ? "DEBIT" : "CREDIT";
  const kind = creditKind === "PROMOTIONAL" ? "PROMOTIONAL" : "MONETARY";
  const idem = idempotencyKey
    ? `wallet:${businessId}:${String(idempotencyKey).slice(0, 160)}`
    : `wallet:${businessId}:${customerId}:${crypto.randomUUID()}`;

  return withLock(`wallet:${businessId}:${customerId}`, async () => {
    if (idempotencyKey) {
      const dup = await executeAdminGraphql(
        `query FindDupWallet($reason: String!) {
          platformAuditLogs(where: { _and: [{ targetType: { eq: "WALLET_LEDGER" } }, { reason: { eq: $reason } }] }, limit: 1) { id }
        }`,
        { reason: idem }
      );
      if (dup?.platformAuditLogs?.length > 0) {
        return { ok: false, status: 409, message: "Duplicate wallet transaction prevented." };
      }
    }

    const entries = await getCustomerWalletEntries(businessId, customerId);
    const bal = computeWalletBalances(entries);
    let nextMonetary = bal.monetaryBalance;
    let nextPromo = bal.promoBalance;

    if (dir === "DEBIT") {
      if (kind === "PROMOTIONAL") {
        if (nextPromo < absAmt) return { ok: false, status: 422, message: "Insufficient promotional wallet balance." };
        nextPromo = round2(nextPromo - absAmt);
      } else {
        if (nextMonetary < absAmt) return { ok: false, status: 422, message: "Insufficient monetary wallet balance." };
        nextMonetary = round2(nextMonetary - absAmt);
      }
    } else {
      if (kind === "PROMOTIONAL") nextPromo = round2(nextPromo + absAmt);
      else nextMonetary = round2(nextMonetary + absAmt);
    }

    const meta = {
      businessId,
      customerId,
      direction: dir,
      creditKind: kind,
      source,
      amount: absAmt,
      monetaryBalanceAfter: nextMonetary,
      promoBalanceAfter: nextPromo,
      referenceId,
      expiresAt,
      note: String(note || "").slice(0, 250),
      createdAt: new Date().toISOString(),
    };

    const res = await executeAdminGraphql(
      `mutation InsertWalletTx($actorUserId: UUID, $action: String!, $targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
        platformAuditLog_insert(data: {
          actorUserId: $actorUserId, action: $action, targetType: "WALLET_LEDGER",
          targetId: $targetId, reason: $reason, result: "SUCCESS",
          summary: $summary, metadataJson: $metadataJson
        })
      }`,
      {
        actorUserId: isValidUuid(actorUserId) ? actorUserId : null,
        action: source,
        targetId: customerId,
        reason: idem,
        summary: `Wallet ${dir} (${kind}) ₹${absAmt.toFixed(2)}: ${note || source}`.slice(0, 255),
        metadataJson: JSON.stringify(meta),
      }
    );

    return {
      ok: true,
      entry: { id: res?.platformAuditLog_insert?.id || null, ...meta },
      balances: { monetaryBalance: nextMonetary, promoBalance: nextPromo, totalBalance: round2(nextMonetary + nextPromo) },
    };
  });
}

// ---------------------------------------------------------------------------
// 3. Gift Cards (Fixed Value, Expiry, Partial Redemption)
// ---------------------------------------------------------------------------

function generateGiftCardCode() {
  const part = () => crypto.randomBytes(2).toString("hex").toUpperCase();
  return `VVGC-${part()}-${part()}`;
}

export async function createGiftCard(session, body) {
  const businessId = session.business?.id;
  const initialValue = round2(body?.initialValue);
  if (!isValidUuid(businessId) || initialValue <= 0) {
    return { ok: false, status: 422, message: "Positive gift card value is required." };
  }
  const cfg = await getExtendedLoyaltyConfig(businessId);
  const expiryDays = Math.max(1, Math.min(3650, Math.floor(Number(body?.expiryDays ?? cfg.giftCards.defaultExpiryDays) || 365)));
  const code = body?.code ? String(body.code).trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32) : generateGiftCardCode();
  const existing = await getPlatformConfigRecord(giftCardKey(code), null);
  if (existing.exists) {
    return { ok: false, status: 409, message: `Gift card code ${code} already exists.` };
  }

  const card = {
    code,
    businessId,
    initialValue,
    remainingBalance: initialValue,
    currency: "INR",
    status: "ACTIVE",
    recipientName: String(body?.recipientName || "").trim().slice(0, 120),
    recipientPhone: String(body?.recipientPhone || "").trim().slice(0, 30),
    expiresAt: new Date(Date.now() + expiryDays * 86_400_000).toISOString(),
    createdByUserId: session.user.id,
    createdAt: new Date().toISOString(),
  };

  await upsertPlatformConfigRecord({
    configKey: giftCardKey(code),
    category: "GIFT_CARD",
    value: card,
    updatedByUserId: session.user.id,
  });

  return { ok: true, giftCard: card };
}

export async function listBusinessGiftCards(businessId) {
  const data = await executeAdminGraphql(
    `query ListGiftCards {
      platformConfigs(where: { category: { eq: "GIFT_CARD" } }) { valueJson updatedAt }
    }`,
    {}
  );
  return (data?.platformConfigs || [])
    .map((r) => parseJsonSafe(r.valueJson, null))
    .filter((c) => c && c.businessId === businessId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function redeemGiftCard(session, { code, amount, saleOrderId = null, idempotencyKey = null }) {
  const businessId = session.business?.id;
  const cleanCode = String(code || "").trim().toUpperCase();
  const reqAmt = round2(amount);
  if (!cleanCode || reqAmt <= 0) {
    return { ok: false, status: 422, message: "Valid gift card code and positive amount are required." };
  }

  return withLock(`gc:${cleanCode}`, async () => {
    const rec = await getPlatformConfigRecord(giftCardKey(cleanCode), null);
    const card = rec.value;
    if (!rec.exists || !card || card.businessId !== businessId) {
      return { ok: false, status: 404, message: "Gift card not found for this business." };
    }
    if (card.status !== "ACTIVE") {
      return { ok: false, status: 422, message: `Gift card is ${card.status}.` };
    }
    if (card.expiresAt && new Date(card.expiresAt).getTime() <= Date.now()) {
      return { ok: false, status: 422, message: "Gift card has expired." };
    }
    if (card.remainingBalance <= 0) {
      return { ok: false, status: 422, message: "Gift card has zero remaining balance." };
    }

    const redeemAmount = Math.min(reqAmt, card.remainingBalance);
    const remaining = round2(card.remainingBalance - redeemAmount);
    const nextCard = {
      ...card,
      remainingBalance: remaining,
      status: remaining === 0 ? "REDEEMED" : "ACTIVE",
      lastRedeemedAt: new Date().toISOString(),
    };

    const idem = idempotencyKey ? `gc:${cleanCode}:${idempotencyKey}` : `gc:${cleanCode}:${crypto.randomUUID()}`;
    await upsertPlatformConfigRecord({
      configKey: giftCardKey(cleanCode),
      category: "GIFT_CARD",
      value: nextCard,
      updatedByUserId: session.user.id,
    });
    await executeAdminGraphql(
      `mutation InsertGcTx($actorUserId: UUID, $targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
        platformAuditLog_insert(data: {
          actorUserId: $actorUserId, action: "GIFT_CARD_REDEEM", targetType: "GIFT_CARD_TX",
          targetId: $targetId, reason: $reason, result: "SUCCESS",
          summary: $summary, metadataJson: $metadataJson
        })
      }`,
      {
        actorUserId: isValidUuid(session.user?.id) ? session.user.id : null,
        targetId: businessId,
        reason: idem,
        summary: `Redeemed ₹${redeemAmount.toFixed(2)} from ${cleanCode} (rem ₹${remaining.toFixed(2)})`,
        metadataJson: JSON.stringify({ code: cleanCode, redeemAmount, remainingBalance: remaining, saleOrderId }),
      }
    );
    return { ok: true, redeemedAmount: redeemAmount, giftCard: nextCard };
  });
}

// ---------------------------------------------------------------------------
// 4. Referral System (Unique Codes + Fraud Prevention)
// ---------------------------------------------------------------------------

export function deriveReferralCode(customerId) {
  const hash = crypto.createHash("sha256").update(`vvref:${customerId}`).digest("hex").slice(0, 6).toUpperCase();
  return `VVREF-${hash}`;
}

export async function ensureCustomerReferralCode(businessId, customerId) {
  const code = deriveReferralCode(customerId);
  const existing = await getPlatformConfigRecord(referralCodeKey(code), null);
  if (!existing.exists) {
    await upsertPlatformConfigRecord({
      configKey: referralCodeKey(code),
      category: "REFERRAL_CODE",
      value: { code, businessId, customerId, createdAt: new Date().toISOString() },
    });
  }
  return code;
}

export async function claimReferralCode({ businessId, refereeCustomerId, referralCode, actorUserId = null }) {
  const cleanCode = String(referralCode || "").trim().toUpperCase();
  if (!cleanCode) return { ok: false, status: 422, message: "Enter a referral code." };

  const [cfg, codeRec] = await Promise.all([
    getExtendedLoyaltyConfig(businessId),
    getPlatformConfigRecord(referralCodeKey(cleanCode), null),
  ]);
  if (!cfg.referral?.enabled) {
    return { ok: false, status: 403, message: "Referral program is currently disabled." };
  }
  if (!codeRec.exists || codeRec.value?.businessId !== businessId) {
    return { ok: false, status: 404, message: "Invalid referral code." };
  }
  const referrerCustomerId = codeRec.value.customerId;
  if (referrerCustomerId === refereeCustomerId) {
    return { ok: false, status: 422, message: "Self-referral is not allowed." };
  }

  // Prevent duplicate referral claims by the same referee
  const existingClaim = await executeAdminGraphql(
    `query CheckRefClaim($referee: String!) {
      platformAuditLogs(where: { _and: [{ targetType: { eq: "REFERRAL_EVENT" } }, { reason: { eq: $referee } }] }, limit: 1) { id }
    }`,
    { referee: `referee:${businessId}:${refereeCustomerId}` }
  );
  if (existingClaim?.platformAuditLogs?.length > 0) {
    return { ok: false, status: 409, message: "You have already redeemed a referral code." };
  }

  const expiresAt = cfg.wallet.promoExpiryDays
    ? new Date(Date.now() + cfg.wallet.promoExpiryDays * 86_400_000).toISOString()
    : null;

  if (cfg.referral.referrerRewardValue > 0) {
    await postWalletTransaction({
      businessId,
      customerId: referrerCustomerId,
      direction: "CREDIT",
      creditKind: "PROMOTIONAL",
      source: "REFERRAL_REWARD",
      amount: cfg.referral.referrerRewardValue,
      expiresAt,
      note: `Referral reward (${cleanCode})`,
      actorUserId,
      idempotencyKey: `ref-referrer:${refereeCustomerId}`,
    });
  }
  if (cfg.referral.refereeRewardValue > 0) {
    await postWalletTransaction({
      businessId,
      customerId: refereeCustomerId,
      direction: "CREDIT",
      creditKind: "PROMOTIONAL",
      source: "REFERRAL_SIGNUP_BONUS",
      amount: cfg.referral.refereeRewardValue,
      expiresAt,
      note: `Welcome referral bonus (${cleanCode})`,
      actorUserId,
      idempotencyKey: `ref-referee:${refereeCustomerId}`,
    });
  }

  await executeAdminGraphql(
    `mutation InsertRefEvent($targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        action: "REFERRAL_CLAIMED", targetType: "REFERRAL_EVENT",
        targetId: $targetId, reason: $reason, result: "SUCCESS",
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      targetId: businessId,
      reason: `referee:${businessId}:${refereeCustomerId}`,
      summary: `Referral ${cleanCode} claimed`,
      metadataJson: JSON.stringify({ code: cleanCode, referrerCustomerId, refereeCustomerId }),
    }
  );

  return { ok: true, referrerReward: cfg.referral.referrerRewardValue, refereeReward: cfg.referral.refereeRewardValue };
}

// ---------------------------------------------------------------------------
// 5. Business & Super Admin Overviews
// ---------------------------------------------------------------------------

export async function getRewardsHubOverview(businessId) {
  const [config, entitlement, giftCards, custData, refData, walletData] = await Promise.all([
    getExtendedLoyaltyConfig(businessId),
    checkRewardsEntitlement(businessId),
    listBusinessGiftCards(businessId),
    executeAdminGraphql(
      `query GetCustForRewards($businessId: UUID!) {
        customers(where: { businessId: { eq: $businessId } }) { id fullName phone loyaltyTier loyaltyPoints totalSpent }
      }`,
      { businessId }
    ),
    executeAdminGraphql(
      `query GetRefEvents($businessId: UUID!) {
        platformAuditLogs(where: { _and: [{ targetType: { eq: "REFERRAL_EVENT" } }, { targetId: { eq: $businessId } }] }) {
          id summary metadataJson createdAt
        }
      }`,
      { businessId }
    ),
    executeAdminGraphql(
      `query GetBizWalletLogs {
        platformAuditLogs(where: { targetType: { eq: "WALLET_LEDGER" } }, orderBy: [{ createdAt: DESC }], limit: 300) {
          id action targetId summary metadataJson createdAt
        }
      }`,
      {}
    ),
  ]);

  const customers = custData?.customers || [];
  const tierDistribution = {};
  for (const c of customers) {
    tierDistribution[c.loyaltyTier || "BRONZE"] = (tierDistribution[c.loyaltyTier || "BRONZE"] || 0) + 1;
  }
  const walletLogs = (walletData?.platformAuditLogs || [])
    .map((r) => ({ id: r.id, action: r.action, customerId: r.targetId, summary: r.summary, createdAt: r.createdAt, ...parseJsonSafe(r.metadataJson, {}) }))
    .filter((w) => w.businessId === businessId);

  const giftCardLiability = round2(
    giftCards.filter((g) => g.status === "ACTIVE").reduce((s, g) => s + Number(g.remainingBalance || 0), 0)
  );

  return {
    config,
    entitlement,
    analytics: {
      totalCustomers: customers.length,
      totalPointsOutstanding: customers.reduce((s, c) => s + Number(c.loyaltyPoints || 0), 0),
      tierDistribution,
      activeGiftCards: giftCards.filter((g) => g.status === "ACTIVE").length,
      giftCardLiability,
      totalReferrals: (refData?.platformAuditLogs || []).length,
      walletTransactionsCount: walletLogs.length,
    },
    customers,
    giftCards,
    walletLogs: walletLogs.slice(0, 50),
    referrals: (refData?.platformAuditLogs || []).slice(0, 30),
  };
}

export async function getSuperAdminRewardsOverview() {
  const [bizData, gcData, refData, walletData] = await Promise.all([
    executeAdminGraphql(`query { businesses { id name status } businessSubscriptions { businessId planCode status createdAt } }`, {}),
    executeAdminGraphql(`query { platformConfigs(where: { category: { eq: "GIFT_CARD" } }) { valueJson } }`, {}),
    executeAdminGraphql(`query { platformAuditLogs(where: { targetType: { eq: "REFERRAL_EVENT" } }) { targetId } }`, {}),
    executeAdminGraphql(`query { platformAuditLogs(where: { targetType: { eq: "WALLET_LEDGER" } }) { metadataJson } }`, {}),
  ]);

  const gcByBiz = new Map();
  for (const r of gcData?.platformConfigs || []) {
    const c = parseJsonSafe(r.valueJson, null);
    if (c?.businessId) gcByBiz.set(c.businessId, (gcByBiz.get(c.businessId) || 0) + 1);
  }
  const refByBiz = new Map();
  for (const r of refData?.platformAuditLogs || []) {
    if (r?.targetId) refByBiz.set(r.targetId, (refByBiz.get(r.targetId) || 0) + 1);
  }
  const walletByBiz = new Map();
  for (const r of walletData?.platformAuditLogs || []) {
    const m = parseJsonSafe(r.metadataJson, {});
    if (m?.businessId) walletByBiz.set(m.businessId, (walletByBiz.get(m.businessId) || 0) + 1);
  }
  const latestSub = new Map();
  for (const s of [...(bizData?.businessSubscriptions || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))) {
    if (!latestSub.has(s.businessId)) latestSub.set(s.businessId, s);
  }

  const businesses = (bizData?.businesses || [])
    .filter((b) => b.status !== "ARCHIVED")
    .map((b) => ({
      businessId: b.id,
      businessName: b.name,
      planCode: latestSub.get(b.id)?.planCode || "FREE",
      giftCards: gcByBiz.get(b.id) || 0,
      referrals: refByBiz.get(b.id) || 0,
      walletTransactions: walletByBiz.get(b.id) || 0,
    }));

  return {
    totals: {
      totalGiftCards: businesses.reduce((s, b) => s + b.giftCards, 0),
      totalReferrals: businesses.reduce((s, b) => s + b.referrals, 0),
      totalWalletTransactions: businesses.reduce((s, b) => s + b.walletTransactions, 0),
    },
    businesses,
  };
}
