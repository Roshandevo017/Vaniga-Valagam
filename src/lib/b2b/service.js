import crypto from "node:crypto";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { isValidUuid } from "@/lib/branch/service";
import { USER_ROLES } from "@/lib/auth/rbac";
import { calculateGstLine } from "@/lib/gst/gst-calculator";
import { determinePlaceOfSupply } from "@/lib/gst/gst-place-of-supply";
import { normalizeIndianState } from "@/lib/gst/gst-validator";

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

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
  const gstin = String(body?.gstin ?? existing.gstin ?? "").trim().toUpperCase();
  if (gstin && !GSTIN_REGEX.test(gstin)) {
    return { ok: false, status: 422, message: "Invalid GSTIN format." };
  }
  if (body?.creditTermDays !== undefined && (!Number.isFinite(Number(body.creditTermDays)) || Number(body.creditTermDays) < 0 || Number(body.creditTermDays) > 180)) {
    return { ok: false, status: 422, message: "Credit term days must be a finite number between 0 and 180." };
  }
  if (body?.discountPercent !== undefined && (!Number.isFinite(Number(body.discountPercent)) || Number(body.discountPercent) < 0 || Number(body.discountPercent) > 50)) {
    return { ok: false, status: 422, message: "Dealer discount percent must be between 0 and 50." };
  }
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
    gstin: gstin.slice(0, 20),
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
  if (scopeType === "PRODUCT" || scopeType === "CATEGORY") {
    if (!isValidUuid(scopeValue)) {
      return { ok: false, status: 422, message: `Valid ${scopeType.toLowerCase()} ID is required.` };
    }
    const queryStr = scopeType === "PRODUCT"
      ? `query VerifyB2bProduct($id: UUID!) { product(id: $id) { id businessId } }`
      : `query VerifyB2bCategory($id: UUID!) { category(id: $id) { id businessId } }`;
    const check = await executeAdminGraphql(queryStr, { id: scopeValue });
    const entity = scopeType === "PRODUCT" ? check?.product : check?.category;
    if (!entity || entity.businessId !== businessId) {
      return { ok: false, status: 404, message: `${scopeType === "PRODUCT" ? "Product" : "Category"} not found in this business.` };
    }
  }
  const moqRaw = body?.moq !== undefined ? Number(body.moq) : 5;
  if (!Number.isFinite(moqRaw) || moqRaw < 1) {
    return { ok: false, status: 422, message: "MOQ must be a finite number of at least 1." };
  }
  const bulkDiscRaw = body?.bulkDiscountPercent !== undefined ? Number(body.bulkDiscountPercent) : 0;
  if (!Number.isFinite(bulkDiscRaw) || bulkDiscRaw < 0 || bulkDiscRaw > 80) {
    return { ok: false, status: 422, message: "Bulk discount percent must be between 0 and 80." };
  }
  const tierPriceRaw = body?.tierUnitPrice !== undefined && body?.tierUnitPrice !== null && body?.tierUnitPrice !== "" ? Number(body.tierUnitPrice) : null;
  if (tierPriceRaw !== null && (!Number.isFinite(tierPriceRaw) || tierPriceRaw <= 0)) {
    return { ok: false, status: 422, message: "Tier unit price must be a positive finite number." };
  }

  const id = body?.id ? String(body.id) : `rule-${crypto.randomBytes(3).toString("hex")}`;
  const rule = {
    id,
    scopeType,
    scopeValue,
    label: String(body?.label || scopeValue).slice(0, 120),
    moq: Math.max(1, Math.floor(moqRaw)),
    bulkDiscountPercent: Math.max(0, Math.min(80, round2(bulkDiscRaw))),
    tierUnitPrice: tierPriceRaw !== null ? round2(tierPriceRaw) : null,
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
  const data = businessId
    ? await executeAdminGraphql(
        `query ListB2bLogsScoped($targetType: String!, $businessId: UUID!) {
          platformAuditLogs(where: { _and: [{ targetType: { eq: $targetType } }, { targetId: { eq: $businessId } }] }, orderBy: [{ createdAt: DESC }], limit: 300) {
            id actorUserId action targetId reason result summary metadataJson createdAt
          }
        }`,
        { targetType, businessId }
      )
    : await executeAdminGraphql(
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

  const [rules, data, dealerRec] = await Promise.all([
    getWholesalePricingRules(businessId),
    executeAdminGraphql(
      `query GetB2bCatalog($businessId: UUID!, $branchId: UUID!) {
        branch(id: $branchId) { id businessId name state isActive }
        products(where: { businessId: { eq: $businessId } }) { id name sku brand categoryId sellingPrice taxRate taxInclusive isActive }
        inventoryItems(where: { _and: [{ businessId: { eq: $businessId } }, { branchId: { eq: $branchId } }] }) {
          id productId quantityOnHand reservedQuantity
        }
      }`,
      { businessId, branchId }
    ),
    isValidUuid(dealer?.customerId) ? getPlatformConfigRecord(dealerKey(dealer.customerId), null) : Promise.resolve({ value: null }),
  ]);

  const branch = data?.branch;
  if (!branch || branch.businessId !== businessId) return { ok: false, status: 404, message: "Branch not found." };
  const verifiedDealer = dealerRec?.value && dealerRec.value.businessId === businessId ? dealerRec.value : null;
  const authoritativeDiscountPercent = verifiedDealer ? Number(verifiedDealer.discountPercent || 0) : 0;
  const effectiveGstin = verifiedDealer?.gstin || dealer?.gstin || "";
  const supply = determinePlaceOfSupply({
    transactionType: "SALE",
    businessState: normalizeIndianState(branch.state),
    customerState: normalizeIndianState(null, effectiveGstin),
  });
  const prodMap = new Map((data?.products || []).map((p) => [p.id, p]));
  const invMap = new Map((data?.inventoryItems || []).map((i) => [i.productId, i]));

  const pricedItems = [];
  let subtotal = 0;
  let taxAmount = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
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
      dealerDiscountPercent: authoritativeDiscountPercent,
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
    const netAmount = round2(pricing.wholesaleUnitPrice * qty);
    const gst = calculateGstLine({
      netAmount,
      product: prod,
      supplyType: supply.supplyType,
    });
    subtotal = round2(subtotal + gst.taxableAmount);
    taxAmount = round2(taxAmount + gst.taxAmount);
    cgstAmount = round2(cgstAmount + gst.cgstAmount);
    sgstAmount = round2(sgstAmount + gst.sgstAmount);
    igstAmount = round2(igstAmount + gst.igstAmount);
    const lineTotal = gst.lineTotal;
    grandTotal = round2(grandTotal + lineTotal);
    pricedItems.push({
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku,
      quantity: qty,
      retailPrice: pricing.retailPrice,
      unitPrice: pricing.wholesaleUnitPrice,
      taxableAmount: gst.taxableAmount,
      taxRate: gst.taxRate,
      taxAmount: gst.taxAmount,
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
    customerId: verifiedDealer?.customerId || dealer?.customerId || null,
    companyName: verifiedDealer?.companyName || dealer?.companyName || "Wholesale Customer",
    gstin: effectiveGstin,
    branchId: branch.id,
    branchName: branch.name,
    items: pricedItems,
    subtotal,
    taxAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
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

  if (kind === "ORDER") {
    const now = new Date().toISOString();
    for (const item of pricedItems) {
      const inv = invMap.get(item.productId);
      if (!inv?.id) continue;
      const nextReserved = Number(inv.reservedQuantity || 0) + item.quantity;
      await executeAdminGraphql(
        `mutation ReserveB2bStock($id: UUID!, $reservedQuantity: Int!, $updatedAt: Timestamp!) {
          inventoryItem_update(id: $id, data: { reservedQuantity: $reservedQuantity, updatedAt: $updatedAt })
        }`,
        { id: inv.id, reservedQuantity: nextReserved, updatedAt: now }
      ).catch(() => null);
    }
  }

  return { ok: true, id: res?.platformAuditLog_insert?.id || null, ...payload, status: initialStatus };
}

export async function updateB2bDocumentStatus(session, { id, targetType, status }) {
  const businessId = session.business?.id;
  if (!isValidUuid(id)) return { ok: false, status: 422, message: "Invalid ID." };
  const nextStatus = String(status || "").trim().toUpperCase();
  const transitions =
    targetType === QUOTATION_TARGET_TYPE
      ? {
          REQUESTED: ["APPROVED", "REJECTED", "CONVERTED", "EXPIRED"],
          APPROVED: ["CONVERTED", "EXPIRED"],
          REJECTED: [],
          CONVERTED: [],
          EXPIRED: [],
        }
      : {
          PENDING_APPROVAL: ["APPROVED", "REJECTED", "CANCELLED"],
          APPROVED: ["COMPLETED", "CANCELLED"],
          REJECTED: [],
          COMPLETED: [],
          CANCELLED: [],
        };
  const allAllowed = new Set(Object.keys(transitions));
  if (!allAllowed.has(nextStatus)) {
    return { ok: false, status: 422, message: `Invalid status: ${nextStatus}` };
  }
  const data = await executeAdminGraphql(
    `query GetB2bDoc($id: UUID!) { platformAuditLog(id: $id) { id targetType targetId result metadataJson } }`,
    { id }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== targetType || row.targetId !== businessId) {
    return { ok: false, status: 404, message: "Record not found." };
  }
  const currentStatus = String(row.result || "").toUpperCase();
  if (!(transitions[currentStatus] || []).includes(nextStatus)) {
    return { ok: false, status: 409, message: `Cannot transition ${currentStatus} to ${nextStatus}.` };
  }
  await executeAdminGraphql(
    `mutation UpdB2bDoc($id: UUID!, $result: String!) { platformAuditLog_update(id: $id, data: { result: $result }) }`,
    { id, result: nextStatus }
  );
  if (targetType === ORDER_TARGET_TYPE && ["REJECTED", "CANCELLED", "COMPLETED"].includes(nextStatus)) {
    const meta = parseJsonSafe(row.metadataJson, {});
    if (isValidUuid(meta.branchId) && Array.isArray(meta.items)) {
      const now = new Date().toISOString();
      for (const item of meta.items) {
        const qty = Math.max(0, Math.floor(Number(item.quantity || 0)));
        if (!qty || !isValidUuid(item.productId)) continue;
        const invRes = await executeAdminGraphql(
          `query FindB2bInv($businessId: UUID!, $branchId: UUID!, $productId: UUID!) {
            inventoryItems(where: { _and: [{ businessId: { eq: $businessId } }, { branchId: { eq: $branchId } }, { productId: { eq: $productId } }] }, limit: 1) {
              id reservedQuantity
            }
          }`,
          { businessId, branchId: meta.branchId, productId: item.productId }
        ).catch(() => null);
        const inv = invRes?.inventoryItems?.[0];
        if (!inv?.id) continue;
        const nextReserved = Math.max(0, Number(inv.reservedQuantity || 0) - qty);
        await executeAdminGraphql(
          `mutation ReleaseB2bStock($id: UUID!, $reservedQuantity: Int!, $updatedAt: Timestamp!) {
            inventoryItem_update(id: $id, data: { reservedQuantity: $reservedQuantity, updatedAt: $updatedAt })
          }`,
          { id: inv.id, reservedQuantity: nextReserved, updatedAt: now }
        ).catch(() => null);
      }
    }
  }
  return { ok: true, status: nextStatus };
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
