import { apiError, apiSuccess, getCustomerServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  claimReferralCode,
  computeWalletBalances,
  ensureCustomerReferralCode,
  getCustomerWalletEntries,
  getExtendedLoyaltyConfig,
} from "@/lib/loyalty/rewards";

async function resolveShopAndCustomer(slug, authUserId) {
  const shopRes = await executeAdminGraphql(
    `query GetShopRewards($slug: String!) {
      onlineShops(where: { slug: { eq: $slug } }, limit: 1) { businessId shopName }
    }`,
    { slug: String(slug || "").toLowerCase() }
  );
  const shop = shopRes?.onlineShops?.[0];
  if (!shop?.businessId) return { shop: null, customer: null };
  const custRes = await executeAdminGraphql(
    `query GetCustRewards($businessId: UUID!, $authUserId: UUID!) {
      customers(where: { _and: [{ businessId: { eq: $businessId } }, { authUserId: { eq: $authUserId } }] }, limit: 1) {
        id fullName loyaltyPoints loyaltyTier totalSpent
      }
    }`,
    { businessId: shop.businessId, authUserId }
  );
  return { shop, customer: custRes?.customers?.[0] || null };
}

export async function GET(_request, { params }) {
  const session = await getCustomerServerSession();
  if (!session?.authenticated) return apiError("UNAUTHORIZED", "Sign in to view rewards.", 401);
  const { businessSlug } = await params;

  try {
    const { shop, customer } = await resolveShopAndCustomer(businessSlug, session.user.id);
    if (!shop) return apiError("NOT_FOUND", "Store not found.", 404);
    if (!customer) return apiSuccess({ hasProfile: false });

    const [config, walletEntries, referralCode] = await Promise.all([
      getExtendedLoyaltyConfig(shop.businessId),
      getCustomerWalletEntries(shop.businessId, customer.id),
      ensureCustomerReferralCode(shop.businessId, customer.id),
    ]);

    return apiSuccess({
      hasProfile: true,
      points: Number(customer.loyaltyPoints || 0),
      tier: customer.loyaltyTier || "BRONZE",
      totalSpent: Number(customer.totalSpent || 0),
      tiers: config.tiers,
      wallet: {
        balances: computeWalletBalances(walletEntries),
        entries: [...walletEntries].reverse().slice(0, 20),
      },
      referralCode,
      referralRules: config.referral,
    });
  } catch (err) {
    console.error("GET customer rewards failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load your rewards dashboard.", 500);
  }
}

export async function POST(request, { params }) {
  const session = await getCustomerServerSession();
  if (!session?.authenticated) return apiError("UNAUTHORIZED", "Sign in required.", 401);
  const { businessSlug } = await params;

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Invalid JSON.", 400);
  }

  try {
    const { shop, customer } = await resolveShopAndCustomer(businessSlug, session.user.id);
    if (!shop || !customer) return apiError("NOT_FOUND", "Customer account not found.", 404);
    const res = await claimReferralCode({
      businessId: shop.businessId,
      refereeCustomerId: customer.id,
      referralCode: body?.referralCode,
    });
    if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("POST customer referral claim failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to claim referral code.", 500);
  }
}
