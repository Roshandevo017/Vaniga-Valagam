import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { isValidUuid } from "@/lib/branch/service";
import { USER_ROLES } from "@/lib/auth/rbac";

export const B2B_FEATURE_KEY = "B2B_WHOLESALE_PORTAL";
export const QUOTATION_TARGET_TYPE = "B2B_QUOTATION";
export const ORDER_TARGET_TYPE = "B2B_ORDER";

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

const dealerKey = (customerId) => `B2B_DEALER:${customerId}`;
const pricingKey = (businessId) => `B2B_PRICING:${businessId}`;

export function getB2bPermissions(session) {
  const role = session?.user?.role;
  const isOwnerOrAdmin =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;
  const isManager = isOwnerOrAdmin || role === USER_ROLES.BRANCH_MANAGER;
  return { isOwnerOrAdmin, isManager, canView: isManager };
}

export async function checkB2bEntitlement(businessId) {
  let planCode = "FREE";
  try {
    const data = await executeAdminGraphql(
      `query GetPlanForB2b($businessId: UUID!) {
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
  const allowed = await isPlatformFeatureEnabledForBusiness(businessId, planCode, B2B_FEATURE_KEY);
  return { allowed, planCode, featureKey: B2B_FEATURE_KEY };
}

// ---------------------------------------------------------------------------
// 1. Dealers (Linked to existing Customer records — zero duplicates!)
// ---------------------------------------------------------------------------

export async function upsertDealerAccount({ businessId, customerId, body, actorUserId = null, isAdmin = false }) {
  if (!isValidUuid(businessId) || !isValidUuid(customerId)) {
    return { ok: false, status: 422, message: "Valid businessId and customerId required." };
  }
  const custData = await executeAdminGraphql(
    `query GetCustForB2b($id: UUID!) { customer(id: $id) { id businessId fullName phone email } }`,
    { id: customerId }
  );
  const customer = custData?.customer;
  if (!customer || customer.businessId !== businessId) {
    return { ok: false, status: 404, message: "Customer not found in this business." };
  }
  const existingRec = await getPlatformConfigRecord(dealerKey(customerId), null);
  const existing = existingRec.value || {};
  const status = isAdmin && ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"].includes(String(body?.status || "").toUpperCase())
    ? String(body.status).toUpperCase()
    : existing.status || "PENDING";

  const dealer = {
    businessId,
    customerId,
    customerName: customer.fullName,
    phone: customer.phone,
    email: customer.email || "",
    companyName: String(body?.companyName ?? existing.companyName ?? customer.fullName).trim().slice(0, 140),
    gstin: String(body?.gstin ?? existing.gstin ?? "").trim().toUpperCase().slice(0, 20),
    creditTermDays: Math.max(0, Math.min(180, Math.floor(Number(body?.creditTermDays ?? existing.creditTermDays ?? 15)))),
    discountPercent: Math.max(0, Math.min(50, round2(body?.discountPercent ?? existing.discountPercent ?? 0))),
    status,
    verified: isAdmin && body?.verified !== undefined ? Boolean(body.verified) : Boolean(existing.verified),
    updatedAt: new Date().toISOString(),
  };

  await upsertPlatformConfigRecord({
    configKey: dealerKey(customerId),
    category: "B2B_DEALER",
    value: dealer,
    updatedByUserId: isValidUuid(actorUserId) ? actorUserId : null,
  });

  if (status === "APPROVED") {
    await executeAdminGraphql(
      `mutation MarkCustWholesale($id: UUID!, $updatedAt: Timestamp!) {
        customer_update(id: $id, data: { segment: "WHOLESALE", updatedAt: $updatedAt })
      }`,
      { id: customerId, updatedAt: new Date().toISOString() }
    ).catch(() => null);
  }

  return { ok: true, dealer };
}

export async function listBusinessDealers(businessId) {
  const data = await executeAdminGraphql(
    `query ListB2bDealers { platformConfigs(where: { category: { eq: "B2B_DEALER" } }) { valueJson } }`,
    {}
  );
  return (data?.platformConfigs || [])
    .map((r) => parseJsonSafe(r.valueJson, null))
    .filter((d) => d && d.businessId === businessId)
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
}

// ---------------------------------------------------------------------------
// 2. Wholesale Pricing Rules (MOQ + Quantity Tiers + Bulk Discounts)
// ---------------------------------------------------------------------------

export async function getWholesalePricingRules(businessId) {
  const rec = await getPlatformConfigRecord(pricingKey(businessId), { rules: [] });
  return Array.isArray(rec.value?.rules) ? rec.value.rules : [];
}

export async function saveWholesalePricingRule(session, body) {
  const businessId = session.business?.id;
  const rules = await getWholesalePricingRules(businessId);
  const scopeType = ["PRODUCT", "CATEGORY", "BRAND"].includes(String(body?.scopeType || "").toUpperCase())
    ? String(body.scopeType).toUpperCase()
    : "PRODUCT";
  const scopeValue = String(body?.scopeValue || "").trim();
  if (!scopeValue) return { ok: false, status: 422, message: "Select a product, category, or brand." };

  const id = body?.id ? String(body.id) : `rule-${crypto.randomBytes(3).toString("hex")}`;
  const rule = {
    id,
    scopeType,
    scopeValue,
    label: String(body?.label || scopeValue).slice(0, 120),
    moq: Math.max(1, Math.floor(Number(body?.moq || 5))),
    bulkDiscountPercent: Math.max(0, Math.min(80, round2(body?.bulkDiscountPercent || 0))),
    tierUnitPrice: body?.tierUnitPrice ? round2(body.tierUnitPrice) : null,
    expiresAt: body?.expiresAt || null,
    isActive: body?.isActive !== undefined ? Boolean(body.isActive) : true,
  };
  const idx = rules.findIndex((r) => r.id === id);
  if (idx >= 0) rules[idx] = rule;
  else rules.push(rule);

  await upsertPlatformConfigRecord({
    configKey: pricingKey(businessId),
    category: "B2B_PRICING",
    value: { rules },
    updatedByUserId: session.user.id,
  });
  return { ok: true, rules };
}

/**
 * Authoritative server-side wholesale unit price calculation (prevents client price manipulation).
 */
export function resolveWholesalePrice({ product, rules = [], quantity = 1, dealerDiscountPercent = 0 }) {
  const retailPrice = round2(product.sellingPrice || 0);
  const nowMs = Date.now();
  const active = (rules || []).filter(
    (r) => r.isActive !== false && (!r.expiresAt || new Date(r.expiresAt).getTime() > nowMs)
  );
  const match =
    active.find((r) => r.scopeType === "PRODUCT" && r.scopeValue === product.id) ||
    active.find((r) => r.scopeType === "CATEGORY" && r.scopeValue === product.categoryId) ||
    active.find((r) => r.scopeType === "BRAND" && r.scopeValue && String(r.scopeValue).toLowerCase() === String(product.brand || "").toLowerCase()) ||
    null;

  const moq = match ? Number(match.moq || 1) : 1;
  let unitPrice = retailPrice;
  if (match && quantity >= moq) {
    if (match.tierUnitPrice !== null && match.tierUnitPrice > 0) unitPrice = round2(match.tierUnitPrice);
    else if (match.bulkDiscountPercent > 0) unitPrice = round2(retailPrice * (1 - match.bulkDiscountPercent / 100));
  }
  if (dealerDiscountPercent > 0) {
    unitPrice = round2(unitPrice * (1 - dealerDiscountPercent / 100));
  }
  return { retailPrice, wholesaleUnitPrice: unitPrice, moq, appliedRule: match?.label || null };
}

// ---------------------------------------------------------------------------
// 3. Quotations & Bulk Orders (In-Store Pickup Only — No Home Delivery!)
// ---------------------------------------------------------------------------

async function listLogs(targetType, businessId = null) {
  const data = await executeAdminGraphql(
    `query ListB2bLogs($targetType: String!) {
      platformAuditLogs(where: { targetType: { eq: $targetType } }, orderBy: [{ createdAt: DESC }], limit: 300) {
        id actorUserId action targetId reason result summary metadataJson createdAt
      }
    }`,
    { targetType }
  );
  return (data?.platformAuditLogs || [])
    .map((r) => ({
      id: r.id,
      businessId: r.targetId,
      code: r.reason,
      status: r.result,
      summary: r.summary,
      createdAt: r.createdAt,
      ...parseJsonSafe(r.metadataJson, {}),
    }))
    .filter((x) => !businessId || x.businessId === businessId);
}

export async function createQuotationOrOrder({
  businessId,
  dealer,
  branchId,
  items = [],
  kind = "QUOTATION", // QUOTATION | ORDER
  note = "",
  actorUserId = null,
}) {
  if (!isValidUuid(businessId) || !isValidUuid(branchId) || !Array.isArray(items) || items.length === 0) {
    return { ok: false, status: 422, message: "Valid business, branch, and at least one item are required." };
  }

  const [rules, data] = await Promise.all([
    getWholesalePricingRules(businessId),
    executeAdminGraphql(
      `query GetB2bCatalog($businessId: UUID!, $branchId: UUID!) {
        branch(id: $branchId) { id businessId name isActive }
        products(where: { businessId: { eq: $businessId } }) { id name sku brand categoryId sellingPrice isActive }
        inventoryItems(where: { _and: [{ businessId: { eq: $businessId } }, { branchId: { eq: $branchId } }] }) {
          productId quantityOnHand reservedQuantity
        }
      }`,
      { businessId, branchId }
    ),
  ]);

  const branch = data?.branch;
  if (!branch || branch.businessId !== businessId) return { ok: false, status: 404, message: "Branch not found." };
  const prodMap = new Map((data?.products || []).map((p) => [p.id, p]));
  const invMap = new Map((data?.inventoryItems || []).map((i) => [i.productId, i]));

  const pricedItems = [];
  let grandTotal = 0;

  for (const raw of items) {
    const prod = prodMap.get(raw.productId);
    const qty = Math.floor(Number(raw.quantity || 0));
    if (!prod || !prod.isActive || qty <= 0) {
      return { ok: false, status: 422, message: "Invalid product or quantity." };
    }
    const pricing = resolveWholesalePrice({
      product: prod,
      rules,
      quantity: qty,
      dealerDiscountPercent: Number(dealer?.discountPercent || 0),
    });
    if (qty < pricing.moq) {
      return { ok: false, status: 422, message: `MOQ not met for ${prod.name}. Minimum order quantity is ${pricing.moq}.` };
    }
    if (kind === "ORDER") {
      const inv = invMap.get(prod.id);
      const avail = Math.max(0, Number(inv?.quantityOnHand || 0) - Number(inv?.reservedQuantity || 0));
      if (avail < qty) {
        return { ok: false, status: 409, message: `Insufficient stock for ${prod.name} at ${branch.name}. Available: ${avail}.` };
      }
    }
    const lineTotal = round2(pricing.wholesaleUnitPrice * qty);
    grandTotal = round2(grandTotal + lineTotal);
    pricedItems.push({
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku,
      quantity: qty,
      retailPrice: pricing.retailPrice,
      unitPrice: pricing.wholesaleUnitPrice,
      lineTotal,
    });
  }

  const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const code = `${kind === "ORDER" ? "B2B" : "QTN"}-${d}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const targetType = kind === "ORDER" ? ORDER_TARGET_TYPE : QUOTATION_TARGET_TYPE;
  const initialStatus = kind === "ORDER" ? "PENDING_APPROVAL" : "REQUESTED";
  const validUntil = new Date(Date.now() + 7 * 86_400_000).toISOString();

  const payload = {
    code,
    kind,
    fulfillmentMode: "IN_STORE_PICKUP", // Hard restriction: no home delivery or courier shipping
    customerId: dealer?.customerId || null,
    companyName: dealer?.companyName || "Wholesale Customer",
    gstin: dealer?.gstin || "",
    branchId: branch.id,
    branchName: branch.name,
    items: pricedItems,
    grandTotal,
    validUntil,
    note: String(note || "").slice(0, 250),
    createdAt: new Date().toISOString(),
  };

  const res = await executeAdminGraphql(
    `mutation InsertB2bDoc($actorUserId: UUID, $action: String!, $targetType: String!, $targetId: UUID!, $reason: String!, $result: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        actorUserId: $actorUserId, action: $action, targetType: $targetType,
        targetId: $targetId, reason: $reason, result: $result,
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      actorUserId: isValidUuid(actorUserId) ? actorUserId : null,
      action: kind,
      targetType,
      targetId: businessId,
      reason: code,
      result: initialStatus,
      summary: `${code} • ${payload.companyName} • ₹${grandTotal.toFixed(2)} (${branch.name})`,
      metadataJson: JSON.stringify(payload),
    }
  );

  return { ok: true, id: res?.platformAuditLog_insert?.id || null, ...payload, status: initialStatus };
}

export async function updateB2bDocumentStatus(session, { id, targetType, status }) {
  const businessId = session.business?.id;
  if (!isValidUuid(id)) return { ok: false, status: 422, message: "Invalid ID." };
  const data = await executeAdminGraphql(
    `query GetB2bDoc($id: UUID!) { platformAuditLog(id: $id) { id targetType targetId result metadataJson } }`,
    { id }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== targetType || row.targetId !== businessId) {
    return { ok: false, status: 404, message: "Record not found." };
  }
  await executeAdminGraphql(
    `mutation UpdB2bDoc($id: UUID!, $result: String!) { platformAuditLog_update(id: $id, data: { result: $result }) }`,
    { id, result: String(status).toUpperCase() }
  );
  return { ok: true, status: String(status).toUpperCase() };
}

export async function getB2bOverview(businessId) {
  const [entitlement, dealers, rules, quotations, orders, base] = await Promise.all([
    checkB2bEntitlement(businessId),
    listBusinessDealers(businessId),
    getWholesalePricingRules(businessId),
    listLogs(QUOTATION_TARGET_TYPE, businessId),
    listLogs(ORDER_TARGET_TYPE, businessId),
    executeAdminGraphql(
      `query GetB2bBase($businessId: UUID!) {
        customers(where: { businessId: { eq: $businessId } }) { id fullName phone email }
        products(where: { businessId: { eq: $businessId } }) { id name sku brand categoryId sellingPrice isActive }
        branches(where: { businessId: { eq: $businessId } }) { id name }
      }`,
      { businessId }
    ),
  ]);

  return {
    entitlement,
    dealers,
    rules,
    quotations,
    orders,
    customers: base?.customers || [],
    products: (base?.products || []).filter((p) => p.isActive),
    branches: base?.branches || [],
    stats: {
      approvedDealers: dealers.filter((d) => d.status === "APPROVED").length,
      pendingDealers: dealers.filter((d) => d.status === "PENDING").length,
      openQuotations: quotations.filter((q) => q.status === "REQUESTED").length,
      wholesaleOrderVolume: round2(orders.filter((o) => o.status !== "CANCELLED").reduce((s, o) => s + Number(o.grandTotal || 0), 0)),
    },
  };
}

export async function getSuperAdminB2bOverview() {
  const [bizData, dealerData, quoteData, orderData] = await Promise.all([
    executeAdminGraphql(`query { businesses { id name status } businessSubscriptions { businessId planCode status createdAt } }`, {}),
    executeAdminGraphql(`query { platformConfigs(where: { category: { eq: "B2B_DEALER" } }) { valueJson } }`, {}),
    listLogs(QUOTATION_TARGET_TYPE),
    listLogs(ORDER_TARGET_TYPE),
  ]);
  const dealerCount = new Map();
  for (const r of dealerData?.platformConfigs || []) {
    const d = parseJsonSafe(r.valueJson, null);
    if (d?.businessId) dealerCount.set(d.businessId, (dealerCount.get(d.businessId) || 0) + 1);
  }
  const latestSub = new Map();
  for (const s of [...(bizData?.businessSubscriptions || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))) {
    if (!latestSub.has(s.businessId)) latestSub.set(s.businessId, s);
  }
  return {
    totals: {
      totalDealers: (dealerData?.platformConfigs || []).length,
      totalQuotations: quoteData.length,
      totalOrders: orderData.length,
    },
    businesses: (bizData?.businesses || [])
      .filter((b) => b.status !== "ARCHIVED")
      .map((b) => ({
        businessId: b.id,
        businessName: b.name,
        planCode: latestSub.get(b.id)?.planCode || "FREE",
        dealers: dealerCount.get(b.id) || 0,
        quotations: quoteData.filter((q) => q.businessId === b.id).length,
        orders: orderData.filter((o) => o.businessId === b.id).length,
      })),
  };
}
