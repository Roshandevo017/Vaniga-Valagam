import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { getCustomerCreditSnapshot } from "@/lib/khata/service";
import { computeWalletBalances, getCustomerWalletEntries } from "@/lib/loyalty/rewards";
import { redactSensitiveData } from "@/lib/ai/redact";

const CUSTOMER_BLOCKED_KEYS = [
  "costPrice",
  "margin",
  "profit",
  "supplier",
  "supplierId",
  "internalNotes",
  "wholesaleCost",
  "bankDetails",
  "accountNumber",
  "ifsc",
  "email",
  "phone",
];

function sanitizeCatalogProduct(p) {
  return {
    id: p.id,
    name: p.name,
    category: p.category || null,
    brand: p.brand || null,
    sellingPrice: p.sellingPrice,
    description: p.description ? String(p.description).slice(0, 260) : null,
    inStockBranches: Array.isArray(p.branchAvailability)
      ? p.branchAvailability
          .filter((b) => Number(b.available || b.quantityAvailable || 0) > 0)
          .map((b) => ({
            branchName: b.branchName || b.name,
            available: Boolean(b.inStock ?? true),
          }))
      : [],
  };
}

async function resolveVerifiedCustomerRecord(businessId, customerSession) {
  if (!customerSession?.authenticated || !customerSession?.isCustomer || !customerSession.user?.id) {
    return null;
  }
  const res = await executeAdminGraphql(
    `query FindCustomerForAi($businessId: UUID!, $userId: UUID!) {
      customers(where: { businessId: { eq: $businessId }, authUserId: { eq: $userId }, isActive: { eq: true } }, limit: 2) {
        id fullName loyaltyPoints
      }
    }`,
    { businessId, userId: customerSession.user.id }
  );
  if (res?.customers?.length !== 1) return null;
  return res.customers[0];
}

export const CUSTOMER_TOOL_NAMES = [
  "store_info_and_branches",
  "published_catalog_search",
  "my_account_summary",
];

/**
 * Allow-listed READ-ONLY Customer Storefront tools.
 * - Never exposes cost prices, margins, suppliers, staff details, unpublished products, or other customers' data.
 * - Strictly states that home delivery is NOT offered (in-store pickup / reservation only).
 */
export const CUSTOMER_TOOLS = {
  async store_info_and_branches({ shop }) {
    return redactSensitiveData(
      {
        shopName: shop.shopName,
        tagline: shop.tagline || null,
        description: shop.description ? String(shop.description).slice(0, 300) : null,
        currency: shop.currency || "INR",
        fulfillmentMode: "IN_STORE_PICKUP_ONLY",
        homeDeliveryAvailable: false,
        branches: (shop.branches || []).slice(0, 15).map((b) => ({
          name: b.name,
          address: b.address || null,
          city: b.city || null,
          state: b.state || null,
          openingHours: b.openingHours || b.hours || null,
        })),
        contact: shop.contact
          ? {
              phone: shop.contact.phone || null,
              email: shop.contact.email || null,
              address: shop.contact.address || null,
            }
          : null,
        pickupPolicy: "Browse online and reserve items for in-store pickup at your preferred branch. Home delivery is not available.",
      },
      { extraBlockedKeys: ["costPrice", "margin", "supplier", "bankDetails"] }
    );
  },

  async published_catalog_search({ products, message }) {
    const q = String(message || "").toLowerCase();
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    const matches = (products || []).filter((p) => {
      if (tokens.length === 0) return true;
      const hay = `${p.name || ""} ${p.brand || ""} ${p.category || ""} ${p.description || ""}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    });
    const list = (matches.length > 0 ? matches : products || []).slice(0, 10).map(sanitizeCatalogProduct);
    return redactSensitiveData(
      {
        totalPublishedProducts: (products || []).length,
        matchedCount: matches.length,
        products: list,
      },
      { extraBlockedKeys: CUSTOMER_BLOCKED_KEYS }
    );
  },

  async my_account_summary({ shop, customerSession }) {
    const customer = await resolveVerifiedCustomerRecord(shop.businessId, customerSession);
    if (!customer) {
      return { signedIn: Boolean(customerSession?.authenticated), linkedAccount: false };
    }

    const [ordersRes, reservationsRes, walletEntries, khataSnap] = await Promise.all([
      executeAdminGraphql(
        `query MyOrdersAi($businessId: UUID!, $customerId: UUID!) {
          saleOrders(where: { businessId: { eq: $businessId }, customerId: { eq: $customerId } }, orderBy: [{ createdAt: DESC }], limit: 5) {
            orderNumber status totalAmount soldAt createdAt
          }
        }`,
        { businessId: shop.businessId, customerId: customer.id }
      ).catch(() => ({ saleOrders: [] })),
      executeAdminGraphql(
        `query MyReservationsAi($businessId: UUID!, $customerId: UUID!) {
          platformAuditLogs(
            where: { _and: [{ targetType: { eq: "STORE_RESERVATION" } }, { reason: { eq: $customerId } }] }
            orderBy: [{ createdAt: DESC }]
            limit: 5
          ) { result summary createdAt }
        }`,
        { businessId: shop.businessId, customerId: customer.id }
      ).catch(() => ({ platformAuditLogs: [] })),
      getCustomerWalletEntries(shop.businessId, customer.id).catch(() => []),
      getCustomerCreditSnapshot(shop.businessId, customer.id).catch(() => null),
    ]);

    const wallet = computeWalletBalances(walletEntries || []);

    return redactSensitiveData(
      {
        signedIn: true,
        linkedAccount: true,
        loyaltyPoints: Number(customer.loyaltyPoints || 0),
        walletBalance: wallet?.availableBalance ?? wallet?.balance ?? 0,
        recentOrders: (ordersRes?.saleOrders || []).slice(0, 5).map((o) => ({
          orderNumber: o.orderNumber,
          status: o.status,
          totalAmount: o.totalAmount,
          date: o.soldAt || o.createdAt,
        })),
        recentReservations: (reservationsRes?.platformAuditLogs || []).slice(0, 5).map((r) => ({
          status: r.result,
          summary: r.summary,
          createdAt: r.createdAt,
        })),
        khataBalance: khataSnap?.summary?.outstandingBalance ?? null,
      },
      { extraBlockedKeys: CUSTOMER_BLOCKED_KEYS }
    );
  },
};

export function selectCustomerTools(message, isAuthenticatedCustomer = false) {
  const q = String(message || "").toLowerCase();
  const picked = new Set();

  if (/(branch|location|address|hour|open|close|contact|phone|pickup|deliver|shipping|policy|faq|கிளை|முகவரி|நேரம்|டெலிவரி|பிக்அப்)/.test(q)) {
    picked.add("store_info_and_branches");
  }
  if (/(price|cost|rate|product|item|buy|stock|available|brand|category|compare|பொருள்|விலை|இருப்பு)/.test(q)) {
    picked.add("published_catalog_search");
  }
  if (isAuthenticatedCustomer && /(my |order|reservation|loyalty|point|wallet|khata|credit|balance|history|எனது|ஆர்டர்|புள்ளி|கடன்)/.test(q)) {
    picked.add("my_account_summary");
  }

  if (picked.size === 0) {
    picked.add("store_info_and_branches");
    picked.add("published_catalog_search");
  }
  return Array.from(picked).filter((name) => CUSTOMER_TOOL_NAMES.includes(name));
}

export async function runCustomerTools({ businessSlug, customerSession = null, toolNames = [], message = "" }) {
  if (!businessSlug || typeof businessSlug !== "string") {
    return { ok: false, status: 400, code: "STORE_CONTEXT_REQUIRED", message: "Storefront context is required." };
  }
  const shopRes = await getPublicShopBySlug(businessSlug.trim(), null, true);
  if (!shopRes?.ok || !shopRes.data?.shop) {
    return { ok: false, status: 404, code: "STORE_NOT_FOUND", message: "Storefront not found." };
  }

  const { shop, products } = shopRes.data;
  const results = {};
  for (const name of toolNames) {
    const fn = CUSTOMER_TOOLS[name];
    if (!fn) continue;
    try {
      results[name] = await fn({ shop, products, customerSession, message });
    } catch {
      results[name] = { unavailable: true, reason: "FETCH_FAILED" };
    }
  }
  return {
    ok: true,
    shopName: shop.shopName,
    businessId: shop.businessId,
    data: results,
  };
}
