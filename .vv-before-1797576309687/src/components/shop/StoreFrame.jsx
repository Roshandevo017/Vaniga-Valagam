import { notFound } from "next/navigation";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { getCustomerServerSession } from "@/lib/auth/session";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";
import { resolveStorefrontCssVars } from "@/lib/business-theme/resolve";
import { STORE_THEME_PRESETS } from "@/lib/business-theme/config";
import { getStoreTypeTemplate } from "@/lib/shop/store-types";
import RetailShell from "./RetailShell";
import "./retail.css";

async function shopper(businessId) {
  const session = await getCustomerServerSession();
  if (!session?.authenticated || session.impersonation?.active) return {};
  const result = await query(
    `query StoreAccount($businessId: UUID!, $userId: UUID!) {
    customers(where: {businessId:{eq:$businessId}, authUserId:{eq:$userId}, isActive:{eq:true}}, limit:2) { id }
  }`,
    { businessId, userId: session.user.id },
  );
  if (result.customers?.length !== 1) return { signedIn: true };
  const data = await query(
    `query ShopperHistory($businessId: UUID!, $customerId: UUID!) {
    customerWishlists(where:{businessId:{eq:$businessId},customerId:{eq:$customerId},isActive:{eq:true}}){productId}
    saleOrders(where:{businessId:{eq:$businessId},customerId:{eq:$customerId},transactionType:{eq:"ONLINE_SHOP"}}, orderBy:[{soldAt:DESC}],limit:30){
      invoiceNumber fulfillmentStatus status totalAmount
    }
  }`,
    { businessId, customerId: result.customers[0].id },
  );
  return {
    signedIn: true,
    saved: data.customerWishlists.map((w) => w.productId),
    orders: data.saleOrders,
  };
}

async function ratings(businessId, detail) {
  const data = await query(
    `query StoreRatings($businessId: UUID!) {
    productReviews(where:{businessId:{eq:$businessId},status:{eq:"APPROVED"}}){ productId rating ${detail ? "id content businessReply" : ""} }
  }`,
    { businessId },
  );
  const totals = {};
  for (const r of data.productReviews) {
    const row = (totals[r.productId] ||= { count: 0, sum: 0 });
    if (r.productId === detail) (row.reviews ||= []).push(r);
    row.count++;
    row.sum += r.rating;
  }
  return totals;
}

export default async function StoreFrame({
  slug,
  searchParams,
  children,
  home = false,
  detail,
}) {
  const params = await searchParams;
  const branch = typeof params?.branch === "string" ? params.branch : "";
  const result = await (branch
    ? getPublicShopBySlug(slug, branch)
    : getPublicShopBySlug(slug));
  if (!result.ok) {
    if (result.status >= 500) throw new Error("Shop temporarily unavailable");
    notFound();
  }
  const { shop, products } = result.data;
  const [account, scores] = await Promise.all([
    shopper(shop.businessId).catch(() => ({ unavailable: true })),
    ratings(shop.businessId, detail).catch(() => null),
  ]);
  const { _config, _branches, ...shipping } = shop.shipping;
  const mock =
    shop.payment.mockOnline.isEnabled &&
    process.env.NODE_ENV === "development" &&
    process.env.ENABLE_MOCK_PAYMENTS === "true";
  const storeTypeTpl = getStoreTypeTemplate(shop.storeType);
  const fallbackPreset = STORE_THEME_PRESETS[storeTypeTpl.defaultThemeId] || STORE_THEME_PRESETS.nexora;
  const style = resolveStorefrontCssVars(
    shop.hasPublishedDesign
      ? shop.design
      : {
          themeId: fallbackPreset.id,
          primaryColor: fallbackPreset.primaryColor,
          secondaryColor: fallbackPreset.secondaryColor,
          typography: { fontFamily: fallbackPreset.fontFamily || "inter" },
        },
  );
  const initial = {
    catalog: params?.catalog === "1",
    q: typeof params?.q === "string" ? params.q : "",
    category: typeof params?.category === "string" ? params.category : "",
    saved: params?.saved === "1",
  };
  return (
    <RetailShell
      key={JSON.stringify([slug, branch, initial, account.signedIn])}
      style={style}
      home={home}
      shop={{ ...shop, shipping, branch, mock }}
      initial={initial}
      account={account}
      products={products.map((p) => ({
        ...p,
        score: scores?.[p.id],
        reviews: detail === p.id && scores ? scores[p.id]?.reviews || [] : null,
      }))}
    >
      {children}
    </RetailShell>
  );
}
