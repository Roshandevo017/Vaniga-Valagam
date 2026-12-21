import { apiError, apiSuccess, getCustomerServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  createQuotationOrOrder,
  getWholesalePricingRules,
  resolveWholesalePrice,
  upsertDealerAccount,
} from "@/lib/b2b/service";

export async function GET(_request, { params }) {
  const { businessSlug } = await params;
  const session = await getCustomerServerSession();
  try {
    const shopRes = await executeAdminGraphql(
      `query GetShopB2b($slug: String!) {
        onlineShops(where: { slug: { eq: $slug } }, limit: 1) { businessId shopName }
      }`,
      { slug: String(businessSlug || "").toLowerCase() }
    );
    const shop = shopRes?.onlineShops?.[0];
    if (!shop?.businessId) return apiError("NOT_FOUND", "Store not found.", 404);

    const [rules, raw] = await Promise.all([
      getWholesalePricingRules(shop.businessId),
      executeAdminGraphql(
        `query GetB2bPubCatalog($businessId: UUID!) {
          branches(where: { businessId: { eq: $businessId } }) { id name city isActive }
          products(where: { _and: [{ businessId: { eq: $businessId } }, { isActive: { eq: true } }, { isPublished: { eq: true } }] }) {
            id name sku brand categoryId sellingPrice
          }
          inventoryItems(where: { businessId: { eq: $businessId } }) { branchId productId quantityOnHand reservedQuantity }
        }`,
        { businessId: shop.businessId }
      ),
    ]);

    const catalog = (raw?.products || []).map((p) => {
      const pricing = resolveWholesalePrice({ product: p, rules, quantity: 100 });
      const stock = (raw?.inventoryItems || [])
        .filter((i) => i.productId === p.id)
        .map((i) => ({ branchId: i.branchId, available: Math.max(0, Number(i.quantityOnHand || 0) - Number(i.reservedQuantity || 0)) }));
      return { ...p, ...pricing, stockByBranch: stock };
    });

    return apiSuccess({
      shopName: shop.shopName,
      signedIn: Boolean(session?.authenticated),
      branches: (raw?.branches || []).filter((b) => b.isActive),
      catalog,
    });
  } catch (err) {
    console.error("GET public B2B storefront failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load wholesale catalog.", 500);
  }
}

export async function POST(request, { params }) {
  const { businessSlug } = await params;
  const session = await getCustomerServerSession();
  if (!session?.authenticated) return apiError("UNAUTHORIZED", "Please sign in as a customer to submit wholesale requests.", 401);

  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }

  try {
    const shopRes = await executeAdminGraphql(
      `query GetShopB2bPost($slug: String!) { onlineShops(where: { slug: { eq: $slug } }, limit: 1) { businessId } }`,
      { slug: String(businessSlug || "").toLowerCase() }
    );
    const businessId = shopRes?.onlineShops?.[0]?.businessId;
    if (!businessId) return apiError("NOT_FOUND", "Store not found.", 404);

    const custRes = await executeAdminGraphql(
      `query GetCustB2bPost($businessId: UUID!, $authUserId: UUID!) {
        customers(where: { _and: [{ businessId: { eq: $businessId } }, { authUserId: { eq: $authUserId } }] }, limit: 1) { id fullName }
      }`,
      { businessId, authUserId: session.user.id }
    );
    const customer = custRes?.customers?.[0];
    if (!customer) return apiError("NOT_FOUND", "Customer profile not found for this store.", 404);

    const action = String(body?.action || "QUOTATION").toUpperCase();
    if (action === "REGISTER_DEALER") {
      const res = await upsertDealerAccount({ businessId, customerId: customer.id, body, isAdmin: false });
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    const res = await createQuotationOrOrder({
      businessId,
      dealer: { customerId: customer.id, companyName: body.companyName || customer.fullName, gstin: body.gstin || "" },
      branchId: body.branchId,
      items: body.items,
      kind: action === "ORDER" ? "ORDER" : "QUOTATION",
      note: body.note || "",
    });
    if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res, 201);
  } catch (err) {
    console.error("POST public B2B failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to submit wholesale request.", 500);
  }
}
