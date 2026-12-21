import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getOfferAndLoyaltyPermissions } from "@/lib/loyalty/service";
import {
  claimReferralCode,
  computeWalletBalances,
  createGiftCard,
  getCustomerWalletEntries,
  getRewardsHubOverview,
  postWalletTransaction,
  redeemGiftCard,
  syncCustomerMembershipTier,
  updateExtendedLoyaltyConfig,
} from "@/lib/loyalty/rewards";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getOfferAndLoyaltyPermissions(session);
  if (!perms.canView) return apiError("FORBIDDEN", "Not authorized to view rewards.", 403);

  const { searchParams } = new URL(request.url);
  const customerId = searchParams.get("customerId");

  try {
    if (customerId) {
      const entries = await getCustomerWalletEntries(session.business.id, customerId);
      return apiSuccess({ customerId, balances: computeWalletBalances(entries), entries: [...entries].reverse() });
    }
    const overview = await getRewardsHubOverview(session.business.id);
    return apiSuccess({ ...overview, permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/loyalty/rewards failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load rewards hub.", 500);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getOfferAndLoyaltyPermissions(session);
  if (!perms.canManage) return apiError("FORBIDDEN", "Owner or Admin required to update loyalty policies.", 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const res = await updateExtendedLoyaltyConfig(session, body);
    if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/loyalty/rewards failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save rewards policy.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getOfferAndLoyaltyPermissions(session);
  if (!perms.canManage) return apiError("FORBIDDEN", "Not authorized to manage wallets or gift cards.", 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const action = String(body?.action || "").toUpperCase();
  const businessId = session.business.id;

  try {
    if (action === "WALLET_TX") {
      const res = await postWalletTransaction({
        businessId,
        customerId: body.customerId,
        direction: body.direction || "CREDIT",
        creditKind: body.creditKind || "MONETARY",
        source: body.source || "MANUAL_ADJUSTMENT",
        amount: body.amount,
        note: body.note || "",
        actorUserId: session.user.id,
        idempotencyKey: body.idempotencyKey || null,
      });
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }

    if (action === "CREATE_GIFT_CARD") {
      const res = await createGiftCard(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }

    if (action === "REDEEM_GIFT_CARD") {
      const res = await redeemGiftCard(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }

    if (action === "SYNC_TIER") {
      const res = await syncCustomerMembershipTier(businessId, body.customerId);
      return apiSuccess({ result: res });
    }

    if (action === "CLAIM_REFERRAL") {
      const res = await claimReferralCode({
        businessId,
        refereeCustomerId: body.refereeCustomerId,
        referralCode: body.referralCode,
        actorUserId: session.user.id,
      });
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }

    return apiError("VALIDATION_ERROR", `Unsupported action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/loyalty/rewards failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to execute rewards action.", 500);
  }
}
