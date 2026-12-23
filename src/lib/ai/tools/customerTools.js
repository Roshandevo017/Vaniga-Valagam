import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { getCustomerCreditSnapshot } from "@/lib/khata/service";
import { computeWalletBalances, getCustomerWalletEntries } from "@/lib/loyalty/rewards";
import { redactSensitiveData } from "@/lib/ai/redact";
import {
  buildSupportResponse,
  classifySupportRequest,
  detectCustomerLanguage,
} from "@/lib/ai/securityPolicy";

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

// Stop words stripped when matching product names in EN / Tamil / Tanglish queries
const PRODUCT_STOP_WORDS = new Set([
  "is", "are", "was", "were", "the", "a", "an", "in", "on", "at", "to", "for", "of", "with", "and", "or",
  "do", "does", "did", "you", "your", "have", "has", "got", "can", "i", "me", "my", "we", "our", "this", "that",
  "what", "which", "where", "how", "much", "many", "show", "tell", "give", "find", "check", "please", "pls",
  "product", "products", "item", "items", "stock", "stocks", "available", "availability", "instock", "out",
  "price", "prices", "rate", "cost", "buy", "store", "shop", "branch", "branches", "pickup", "delivery", "home",
  // Tanglish common words
  "iruka", "irukku", "irukka", "irukkuma", "illa", "illai", "kidaikuma", "kidaikkuma", "vilai", "evlo", "evvalavu",
  "enna", "engayavathu", "enga", "kilai", "la", "le", "ku", "da", "pa", "bro", "sir", "madam", "anna", "akka",
  // Tamil common words
  "உள்ளதா", "இருக்கா", "இருக்கு", "கிடைக்குமா", "விலை", "என்ன", "எவ்வளவு", "கிளை", "கிளையில்", "பொருள்", "இருப்பு", "கடையில்", "இல்லை", "உள்ளது",
]);

const STOCK_QUERY_REGEX =
  /(stock|available|availability|in\s*stock|out\s*of\s*stock|left|qty|quantity|have\s+you|do\s+you\s+have|iruka|irukka|irukku|kidaikuma|kidaikkuma|இருக்கா|இருக்கு|கிடைக்குமா|இருப்பு|உள்ளதா)/i;

function detectReplyLanguage(message) {
  const raw = String(message || "");
  if (/[\u0B80-\u0BFF]/.test(raw)) return "ta";
  if (/(iruka|irukka|irukku|kidaikuma|kidaikkuma|vilai|evlo|evvalavu|kilai|illa|illai|venum)/i.test(raw)) {
    return "tanglish";
  }
  return "en";
}

function normalizeBranchAvailability(branchRow) {
  if (!branchRow || typeof branchRow !== "object") return null;
  const rawStatus = String(branchRow.status || "").toUpperCase();
  const hasStockField =
    typeof branchRow.inStock === "boolean" ||
    rawStatus === "IN_STOCK" ||
    rawStatus === "LOW_STOCK" ||
    rawStatus === "OUT_OF_STOCK" ||
    rawStatus === "NOT_STOCKED";

  let status = "UNKNOWN";
  if (rawStatus === "IN_STOCK" || rawStatus === "LOW_STOCK" || rawStatus === "OUT_OF_STOCK" || rawStatus === "NOT_STOCKED") {
    status = rawStatus;
  } else if (typeof branchRow.inStock === "boolean") {
    status = branchRow.inStock ? (branchRow.isLowStock ? "LOW_STOCK" : "IN_STOCK") : "OUT_OF_STOCK";
  }

  const inStock = hasStockField
    ? Boolean(branchRow.inStock ?? (status === "IN_STOCK" || status === "LOW_STOCK"))
    : null;
  const exactStock =
    typeof branchRow.availableStock === "number" && Number.isFinite(branchRow.availableStock)
      ? Math.max(0, branchRow.availableStock)
      : null;

  return {
    branchId: branchRow.branchId || branchRow.id || null,
    branchName: branchRow.branchName || branchRow.name || "Branch",
    branchCode: branchRow.branchCode || null,
    city: branchRow.city || null,
    status,
    inStock,
    isLowStock: Boolean(branchRow.isLowStock || status === "LOW_STOCK"),
    availableStock: exactStock, // null when store hides exact quantities
  };
}

/**
 * Authoritative sanitizer reusing getPublicShopBySlug()'s exact branchAvailability fields:
 * { branchId, branchName, branchCode, city, status, inStock, isLowStock, availableStock }.
 * Never converts missing fields or query errors into "OUT_OF_STOCK".
 */
export function sanitizeCatalogProduct(p) {
  const branches = Array.isArray(p?.branchAvailability)
    ? p.branchAvailability.map(normalizeBranchAvailability).filter(Boolean)
    : null;

  const inStockBranches = branches ? branches.filter((b) => b.inStock === true) : null;
  const outOfStockBranches = branches
    ? branches.filter((b) => b.inStock === false && (b.status === "OUT_OF_STOCK" || b.status === "NOT_STOCKED"))
    : null;

  let overallStatus = "UNKNOWN";
  if (branches && branches.length > 0) {
    if (inStockBranches.length > 0) {
      overallStatus = inStockBranches.every((b) => b.isLowStock) ? "LOW_STOCK" : "IN_STOCK";
    } else if (branches.every((b) => b.status === "OUT_OF_STOCK" || b.status === "NOT_STOCKED")) {
      overallStatus = "OUT_OF_STOCK";
    }
  } else if (typeof p?.inStock === "boolean") {
    overallStatus = p.inStock ? (p.isLowStock ? "LOW_STOCK" : "IN_STOCK") : "OUT_OF_STOCK";
  }

  return {
    id: p.id,
    name: p.name,
    category: p.category || null,
    brand: p.brand || null,
    unit: p.unit || null,
    sellingPrice: p.sellingPrice,
    description: p.description ? String(p.description).slice(0, 220) : null,
    availabilityStatus: overallStatus,
    availableAnywhere: overallStatus === "IN_STOCK" || overallStatus === "LOW_STOCK" ? true : overallStatus === "OUT_OF_STOCK" ? false : null,
    branchAvailability: branches || [],
    inStockBranches: inStockBranches || [],
    outOfStockBranches: outOfStockBranches || [],
  };
}

function extractBranchFilter(message, branches = []) {
  const q = String(message || "").toLowerCase();
  if (!q || !Array.isArray(branches)) return null;
  for (const b of branches) {
    const city = String(b.city || "").split(",")[0].trim().toLowerCase();
    const code = String(b.branchCode || "").trim().toLowerCase();
    const name = String(b.name || b.branchName || "").trim().toLowerCase();
    if (
      (city && city.length >= 3 && q.includes(city)) ||
      (code && code.length >= 3 && q.includes(code)) ||
      (name && name.length >= 4 && q.includes(name))
    ) {
      return b;
    }
  }
  return null;
}

function extractSearchTokens(message, matchedBranch = null) {
  const raw = String(message || "")
    .toLowerCase()
    .replace(/[?!.,;:()[\]{}"'<>]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !PRODUCT_STOP_WORDS.has(t));

  if (!matchedBranch) return raw;
  const branchWords = new Set(
    `${matchedBranch.name || ""} ${matchedBranch.city || ""} ${matchedBranch.branchCode || ""}`
      .toLowerCase()
      .split(/\W+/)
      .filter(Boolean)
  );
  return raw.filter((t) => !branchWords.has(t));
}

function matchProductsByQuery(products = [], tokens = []) {
  const activeProducts = products.filter((p) => p && p.isActive !== false);
  if (tokens.length === 0) {
    return { exactQuery: false, matches: [] };
  }

  const scored = [];
  const phrase = tokens.join(" ");
  for (const p of activeProducts) {
    const name = String(p.name || "").toLowerCase();
    const brand = String(p.brand || "").toLowerCase();
    const category = String(p.category || "").toLowerCase();
    const sku = String(p.sku || "").toLowerCase();
    const hay = `${name} ${brand} ${category} ${sku}`;

    let score = 0;
    if (name === phrase) score += 100;
    else if (phrase.length >= 3 && name.includes(phrase)) score += 60;
    for (const tok of tokens) {
      if (name === tok) score += 50;
      else if (name.includes(tok)) score += 25;
      else if (brand.includes(tok)) score += 10;
      else if (category.includes(tok)) score += 8;
      else if (sku === tok) score += 40;
      else if (hay.includes(tok)) score += 5;
    }
    if (score > 0) scored.push({ product: p, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return { exactQuery: true, matches: scored.map((s) => s.product) };
}

function formatQty(branch, unit, lang) {
  if (typeof branch.availableStock !== "number") return "";
  const u = unit ? ` ${unit}` : "";
  if (lang === "ta") return ` (${branch.availableStock}${u} உள்ளது)`;
  if (lang === "tanglish") return ` (${branch.availableStock}${u} irukku)`;
  return ` (${branch.availableStock}${u} available)`;
}

function formatStatusLabel(status, lang) {
  if (lang === "ta") {
    if (status === "LOW_STOCK") return "குறைந்த இருப்பு";
    if (status === "IN_STOCK") return "இருப்பில் உள்ளது";
    if (status === "OUT_OF_STOCK") return "தற்போது இருப்பு இல்லை";
    if (status === "NOT_STOCKED") return "இந்தக் கிளையில் விற்பனைக்கு இல்லை";
    return "இருப்பு விவரத்தை உறுதிப்படுத்த முடியவில்லை";
  }
  if (lang === "tanglish") {
    if (status === "LOW_STOCK") return "low stock-la irukku";
    if (status === "IN_STOCK") return "in stock (kidaikkum)";
    if (status === "OUT_OF_STOCK") return "ippo out of stock";
    if (status === "NOT_STOCKED") return "intha branch-la stock illa";
    return "stock availability check panna mudiyala";
  }
  if (status === "LOW_STOCK") return "Low stock";
  if (status === "IN_STOCK") return "In stock";
  if (status === "OUT_OF_STOCK") return "Out of stock";
  if (status === "NOT_STOCKED") return "Not stocked at this branch";
  return "Availability could not be verified";
}

/**
 * Generates a 100% deterministic, hallucination-free stock answer directly from
 * authoritative storefront inventory data. Returns null for non-stock/general queries.
 */
export function buildDeterministicStockAnswer({
  shopName,
  message,
  matchedProducts = [],
  exactQuery = false,
  selectedBranch = null,
}) {
  if (!STOCK_QUERY_REGEX.test(String(message || ""))) {
    return null;
  }

  const lang = detectReplyLanguage(message);
  const pickupNote =
    lang === "ta"
      ? "\nகுறிப்பு: கடையில் நேரில் பிக்அப் மட்டுமே (ஹோம் டெலிவரி இல்லை)."
      : lang === "tanglish"
      ? "\nNote: In-store pickup mattum thaan (home delivery illa)."
      : "\nNote: In-store pickup / reservation only (home delivery is not available).";

  // Customer asked about stock for a specific product that wasn't found in published catalog
  if (exactQuery && matchedProducts.length === 0) {
    if (lang === "ta") {
      return `${shopName} கடையில் அந்தப் பெயரில் வெளியிடப்பட்ட பொருள் கிடைக்கவில்லை. பொருளின் சரியான பெயருடன் மீண்டும் கேளுங்கள்.${pickupNote}`;
    }
    if (lang === "tanglish") {
      return `${shopName}-la antha peyar-la published product kidaikala. Correct product name-oda try pannunga.${pickupNote}`;
    }
    return `I couldn't find a matching published product at ${shopName}. Please check the product name and try again.${pickupNote}`;
  }

  if (matchedProducts.length === 0) {
    return null;
  }

  const top = matchedProducts.slice(0, 3).map(sanitizeCatalogProduct);
  const lines = [];

  for (const prod of top) {
    const priceText = prod.sellingPrice != null ? ` (₹${prod.sellingPrice}${prod.unit ? `/${prod.unit}` : ""})` : "";

    if (!Array.isArray(prod.branchAvailability) || prod.branchAvailability.length === 0) {
      lines.push(
        lang === "ta"
          ? `• ${prod.name}${priceText}: இருப்பு விவரத்தை தற்போது உறுதிப்படுத்த முடியவில்லை.`
          : lang === "tanglish"
          ? `• ${prod.name}${priceText}: stock availability ippo verify panna mudiyala.`
          : `• ${prod.name}${priceText}: Availability could not be verified right now.`
      );
      continue;
    }

    if (selectedBranch) {
      const targetId = selectedBranch.id || selectedBranch.branchId;
      const b = prod.branchAvailability.find((row) => row.branchId === targetId);
      if (!b) {
        lines.push(
          lang === "ta"
            ? `• ${prod.name}${priceText}: ${selectedBranch.name || selectedBranch.branchName} கிளையில் இருப்பு விவரத்தை உறுதிப்படுத்த முடியவில்லை.`
            : lang === "tanglish"
            ? `• ${prod.name}${priceText}: ${selectedBranch.name || selectedBranch.branchName} branch-la stock verify panna mudiyala.`
            : `• ${prod.name}${priceText}: Availability at ${selectedBranch.name || selectedBranch.branchName} could not be verified.`
        );
        continue;
      }

      const qty = b.inStock ? formatQty(b, prod.unit, lang) : "";
      const statusText = formatStatusLabel(b.status, lang);
      lines.push(`• ${prod.name}${priceText} — ${b.branchName}: ${statusText}${qty}`);

      if (b.inStock === false) {
        const others = prod.inStockBranches.filter((o) => o.branchId !== targetId);
        if (others.length > 0) {
          const otherList = others
            .map((o) => `${o.branchName}${formatQty(o, prod.unit, lang)}`)
            .join(", ");
          lines.push(
            lang === "ta"
              ? `  மற்ற கிளைகளில் உள்ளது: ${otherList}`
              : lang === "tanglish"
              ? `  Vera branch-la kidaikkum: ${otherList}`
              : `  Available at other branches: ${otherList}`
          );
        }
      }
      continue;
    }

    // No branch specified: report branch-wise availability honestly
    const branchLines = prod.branchAvailability.map((b) => {
      const qty = b.inStock ? formatQty(b, prod.unit, lang) : "";
      return `  - ${b.branchName}: ${formatStatusLabel(b.status, lang)}${qty}`;
    });
    const head =
      lang === "ta"
        ? `• ${prod.name}${priceText} — கிளை வாரியாக இருப்பு:`
        : lang === "tanglish"
        ? `• ${prod.name}${priceText} — branch-wise stock:`
        : `• ${prod.name}${priceText} — Branch availability:`;
    lines.push([head, ...branchLines].join("\n"));
  }

  return `${lines.join("\n\n")}${pickupNote}`;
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
 * - Reuses authoritative getPublicShopBySlug() branchAvailability fields (no stale guessing).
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
          branchId: b.id || b.branchId || null,
          name: b.name,
          address: b.addressLine1 || b.address || null,
          city: b.city || null,
          state: b.state || null,
          openingHours: b.operatingHours || b.openingHours || b.hours || null,
        })),
        contact: shop.contact
          ? {
              phone: shop.contact.phone || null,
              email: shop.contact.email || null,
              address: shop.contact.address || null,
            }
          : null,
        pickupPolicy:
          "Browse online and reserve items for in-store pickup at your preferred branch. Home delivery is not available.",
      },
      { extraBlockedKeys: ["costPrice", "margin", "supplier", "bankDetails"] }
    );
  },

  async published_catalog_search({ shop, products, message }) {
    const matchedBranch = extractBranchFilter(message, shop.branches || []);
    const tokens = extractSearchTokens(message, matchedBranch);
    const { exactQuery, matches } = matchProductsByQuery(products || [], tokens);
    const selectedRaw = exactQuery ? matches : (products || []).filter((p) => p && p.isActive !== false);
    const sanitized = selectedRaw.slice(0, 10).map(sanitizeCatalogProduct);

    return redactSensitiveData(
      {
        totalPublishedProducts: (products || []).filter((p) => p && p.isActive !== false).length,
        matchedCount: exactQuery ? matches.length : sanitized.length,
        exactQuery,
        selectedBranch: matchedBranch ? { branchId: matchedBranch.id, name: matchedBranch.name, city: matchedBranch.city } : null,
        products: sanitized,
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
  if (/(price|cost|rate|product|item|buy|stock|available|brand|category|compare|iruka|irukka|irukku|kidaikuma|பொருள்|விலை|இருப்பு|கிடைக்குமா)/.test(q)) {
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

  let shopRes;
  try {
    // Authoritative storefront service (live PostgreSQL inventory, active branches only, reserved subtracted)
    shopRes = await getPublicShopBySlug(businessSlug.trim(), null, true);
  } catch {
    return {
      ok: false,
      status: 503,
      code: "INVENTORY_UNAVAILABLE",
      message: "Store inventory availability could not be verified right now. Please try again shortly.",
    };
  }

  if (!shopRes?.ok || !shopRes.data?.shop) {
    const code = shopRes?.status >= 500 ? "INVENTORY_UNAVAILABLE" : "STORE_NOT_FOUND";
    const msg =
      shopRes?.status >= 500
        ? "Store inventory availability could not be verified right now. Please try again shortly."
        : "Storefront not found.";
    return { ok: false, status: shopRes?.status || 404, code, message: msg };
  }

  const { shop, products } = shopRes.data;

  // Handle support/help/contact requests deterministically (strictly separating store vs platform support)
  const supportCategory = classifySupportRequest(message);
  if (supportCategory) {
    const lang = detectCustomerLanguage(message);
    const supportResult = await buildSupportResponse({ category: supportCategory, shop, lang });
    return {
      ok: true,
      shopName: shop.shopName,
      businessId: shop.businessId,
      data: { support: supportResult.supportContacts },
      deterministicStockReply: supportResult.reply,
      supportContacts: supportResult.supportContacts,
    };
  }

  const results = {};
  for (const name of toolNames) {
    const fn = CUSTOMER_TOOLS[name];
    if (!fn) continue;
    try {
      results[name] = await fn({ shop, products, customerSession, message });
    } catch {
      results[name] = { unavailable: true, reason: "INVENTORY_UNAVAILABLE" };
    }
  }

  // Deterministic factual stock reply when the customer specifically asks about stock/availability
  const matchedBranch = extractBranchFilter(message, shop.branches || []);
  const tokens = extractSearchTokens(message, matchedBranch);
  const { exactQuery, matches } = matchProductsByQuery(products || [], tokens);
  const deterministicStockReply = buildDeterministicStockAnswer({
    shopName: shop.shopName,
    message,
    matchedProducts: matches,
    exactQuery,
    selectedBranch: matchedBranch,
  });

  return {
    ok: true,
    shopName: shop.shopName,
    businessId: shop.businessId,
    data: results,
    deterministicStockReply,
    supportContacts: null,
  };
}
