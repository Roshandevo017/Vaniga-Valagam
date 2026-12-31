import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { isValidUuid } from "@/lib/branch/service";
import { callConfiguredAiProvider, getGlobalAiConfig } from "./config.js";

export const AI_FEATURE_KEY = "AI_INTELLIGENCE_ASSISTANT";
export const AI_USAGE_TARGET_TYPE = "AI_USAGE_LOG";

const globalForAi = globalThis;
if (!globalForAi.__vvAiCache) {
  globalForAi.__vvAiCache = new Map();
}
if (!globalForAi.__vvAiInflight) {
  globalForAi.__vvAiInflight = new Map();
}
if (!globalForAi.__vvAiCacheStats) {
  globalForAi.__vvAiCacheStats = { hits: 0, misses: 0, deduplicated: 0, invalidations: 0 };
}
const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 200;

function pruneAiCache(now = Date.now()) {
  if (globalForAi.__vvAiCache.size <= MAX_CACHE_ENTRIES) return;
  for (const [k, v] of globalForAi.__vvAiCache.entries()) {
    if (v.expiresAt <= now) globalForAi.__vvAiCache.delete(k);
  }
  while (globalForAi.__vvAiCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = globalForAi.__vvAiCache.keys().next().value;
    if (oldestKey === undefined) break;
    globalForAi.__vvAiCache.delete(oldestKey);
  }
}

/**
 * Invalidates cached BI snapshots strictly for the given businessId.
 * Never affects other businesses' cache entries.
 */
export function invalidateBusinessIntelligenceCache(businessId) {
  if (!businessId) return 0;
  const prefix = `${businessId}:`;
  let removed = 0;
  for (const key of globalForAi.__vvAiCache.keys()) {
    if (key.startsWith(prefix)) {
      globalForAi.__vvAiCache.delete(key);
      removed += 1;
    }
  }
  globalForAi.__vvAiCacheStats.invalidations += removed;
  return removed;
}

export function getBusinessIntelligenceCacheStats() {
  return {
    ...globalForAi.__vvAiCacheStats,
    entries: globalForAi.__vvAiCache.size,
    inflight: globalForAi.__vvAiInflight.size,
    ttlMs: CACHE_TTL_MS,
  };
}

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export async function checkAiEntitlement(businessId) {
  let planCode = "FREE";
  try {
    const data = await executeAdminGraphql(
      `query GetPlanForAi($businessId: UUID!) {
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
  const allowed = await isPlatformFeatureEnabledForBusiness(businessId, planCode, AI_FEATURE_KEY);
  return { allowed, planCode, featureKey: AI_FEATURE_KEY };
}

/**
 * Pure data-driven sales, inventory, purchase reorder & forecast engine.
 * Never fabricates data — every number comes from actual PostgreSQL records.
 */
export async function buildBusinessIntelligence(businessId, { authorizedBranchIds = null, forceRefresh = false } = {}) {
  if (!businessId) {
    throw new Error("businessId is required for business intelligence.");
  }
  const branchKey = Array.isArray(authorizedBranchIds)
    ? [...authorizedBranchIds].sort().join(",")
    : "ALL";
  const scopeKey = `${businessId}:${branchKey}`;
  const now = Date.now();
  const cached = globalForAi.__vvAiCache.get(scopeKey);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    globalForAi.__vvAiCacheStats.hits += 1;
    return { ...cached.data, cached: true };
  }

  // Stampede protection: coalesce concurrent requests for the same business+branch scope
  if (!forceRefresh && globalForAi.__vvAiInflight.has(scopeKey)) {
    globalForAi.__vvAiCacheStats.deduplicated += 1;
    const shared = await globalForAi.__vvAiInflight.get(scopeKey);
    return { ...shared, cached: true };
  }

  globalForAi.__vvAiCacheStats.misses += 1;
  const workPromise = (async () => {

  const [entitlement, aiCfg, raw] = await Promise.all([
    checkAiEntitlement(businessId),
    getGlobalAiConfig({ includeSecret: false }),
    executeAdminGraphql(
      `query GetAiSourceData($businessId: UUID!) {
        branches(where: { businessId: { eq: $businessId } }) { id name isActive }
        productCategories(where: { businessId: { eq: $businessId } }) { id name }
        products(where: { businessId: { eq: $businessId } }) {
          id name sku brand categoryId sellingPrice costPrice isActive
        }
        inventoryItems(where: { businessId: { eq: $businessId } }) {
          id branchId productId quantityOnHand reservedQuantity reorderLevel
        }
        saleOrders(where: { businessId: { eq: $businessId } }) {
          id branchId customerId status totalAmount soldAt createdAt
        }
        saleItems(where: { businessId: { eq: $businessId } }) {
          saleOrderId productId quantity lineTotal
        }
        purchaseOrders(where: { businessId: { eq: $businessId } }) {
          id branchId status totalAmount createdAt
        }
        purchaseItems(where: { businessId: { eq: $businessId } }) {
          purchaseOrderId productId quantityOrdered quantityReceived
        }
      }`,
      { businessId }
    ),
  ]);

  const branchAllow = Array.isArray(authorizedBranchIds) ? new Set(authorizedBranchIds) : null;
  const branches = (raw?.branches || []).filter((b) => !branchAllow || branchAllow.has(b.id));
  const branchMap = new Map(branches.map((b) => [b.id, b.name]));
  const catMap = new Map((raw?.productCategories || []).map((c) => [c.id, c.name]));
  const prodMap = new Map((raw?.products || []).map((p) => [p.id, p]));

  const sales = (raw?.saleOrders || []).filter(
    (s) => s.status !== "CANCELLED" && (!branchAllow || branchAllow.has(s.branchId))
  );
  const validSaleIds = new Set(sales.map((s) => s.id));
  const saleItems = (raw?.saleItems || []).filter((si) => validSaleIds.has(si.saleOrderId));
  const inventory = (raw?.inventoryItems || []).filter((i) => !branchAllow || branchAllow.has(i.branchId));

  const openPoIds = new Set(
    (raw?.purchaseOrders || [])
      .filter((po) => ["DRAFT", "APPROVED", "ORDERED", "PARTIALLY_RECEIVED"].includes(po.status))
      .map((po) => po.id)
  );
  const onOrderByProduct = new Map();
  for (const pi of raw?.purchaseItems || []) {
    if (!openPoIds.has(pi.purchaseOrderId)) continue;
    const rem = Math.max(0, Number(pi.quantityOrdered || 0) - Number(pi.quantityReceived || 0));
    onOrderByProduct.set(pi.productId, (onOrderByProduct.get(pi.productId) || 0) + rem);
  }

  const nowMs = Date.now();
  const d7 = nowMs - 7 * 86_400_000;
  const d30 = nowMs - 30 * 86_400_000;
  const d60 = nowMs - 60 * 86_400_000;

  let salesToday = 0;
  let salesLast7d = 0;
  let salesPrev7d = 0;
  let salesLast30d = 0;
  let salesPrev30d = 0;
  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyRevenue = new Map();
  const branchSalesMap = new Map();
  const custOrders = new Map();

  for (const s of sales) {
    const dt = new Date(s.soldAt || s.createdAt);
    const ms = dt.getTime();
    const amt = Number(s.totalAmount || 0);
    const key = dt.toISOString().slice(0, 10);
    dailyRevenue.set(key, round2((dailyRevenue.get(key) || 0) + amt));
    if (key === todayKey) salesToday = round2(salesToday + amt);
    if (ms >= d7) salesLast7d = round2(salesLast7d + amt);
    else if (ms >= d7 - 7 * 86_400_000) salesPrev7d = round2(salesPrev7d + amt);
    if (ms >= d30) salesLast30d = round2(salesLast30d + amt);
    else if (ms >= d60) salesPrev30d = round2(salesPrev30d + amt);

    const bKey = s.branchId || "UNKNOWN";
    const cur = branchSalesMap.get(bKey) || { branchId: s.branchId, branchName: branchMap.get(s.branchId) || "Branch", orders: 0, revenue: 0 };
    cur.orders += 1;
    cur.revenue = round2(cur.revenue + amt);
    branchSalesMap.set(bKey, cur);

    if (s.customerId) custOrders.set(s.customerId, (custOrders.get(s.customerId) || 0) + 1);
  }

  const productPerf = new Map();
  const categoryPerf = new Map();
  const brandPerf = new Map();
  const soldQty30d = new Map();
  const saleDateById = new Map(sales.map((s) => [s.id, new Date(s.soldAt || s.createdAt).getTime()]));

  for (const si of saleItems) {
    const p = prodMap.get(si.productId);
    const qty = Number(si.quantity || 0);
    const rev = Number(si.lineTotal || 0);
    const cur = productPerf.get(si.productId) || {
      productId: si.productId,
      name: p?.name || "Product",
      sku: p?.sku || "",
      qtySold: 0,
      revenue: 0,
    };
    cur.qtySold += qty;
    cur.revenue = round2(cur.revenue + rev);
    productPerf.set(si.productId, cur);

    const sMs = saleDateById.get(si.saleOrderId) || 0;
    if (sMs >= d30) soldQty30d.set(si.productId, (soldQty30d.get(si.productId) || 0) + qty);

    const catName = catMap.get(p?.categoryId) || "Uncategorized";
    categoryPerf.set(catName, round2((categoryPerf.get(catName) || 0) + rev));

    const brandName = p?.brand || "Unbranded";
    brandPerf.set(brandName, round2((brandPerf.get(brandName) || 0) + rev));
  }

  const sortedProducts = Array.from(productPerf.values()).sort((a, b) => b.revenue - a.revenue);
  const topSelling = sortedProducts.slice(0, 8);
  const slowMoving = (raw?.products || [])
    .filter((p) => p.isActive && (soldQty30d.get(p.id) || 0) <= 1)
    .slice(0, 10)
    .map((p) => ({ productId: p.id, name: p.name, sku: p.sku, qtyLast30d: soldQty30d.get(p.id) || 0 }));

  // Inventory intelligence & Smart Purchase Recommendations (suggestion only!)
  const stockByProduct = new Map();
  for (const inv of inventory) {
    const available = Math.max(0, Number(inv.quantityOnHand || 0) - Number(inv.reservedQuantity || 0));
    const cur = stockByProduct.get(inv.productId) || {
      productId: inv.productId,
      onHand: 0,
      reserved: 0,
      available: 0,
      reorderLevel: 0,
    };
    cur.onHand += Number(inv.quantityOnHand || 0);
    cur.reserved += Number(inv.reservedQuantity || 0);
    cur.available += available;
    cur.reorderLevel = Math.max(cur.reorderLevel, Number(inv.reorderLevel || 0));
    stockByProduct.set(inv.productId, cur);
  }

  const lowStockAlerts = [];
  const deadStock = [];
  const overstock = [];
  const purchaseRecommendations = [];

  for (const [productId, st] of stockByProduct.entries()) {
    const p = prodMap.get(productId);
    if (!p || !p.isActive) continue;
    const velocity30 = (soldQty30d.get(productId) || 0) / 30;
    const daysOfCover = velocity30 > 0 ? Math.round(st.available / velocity30) : null;
    const qtyOnOrder = onOrderByProduct.get(productId) || 0;

    if (st.available <= st.reorderLevel || (daysOfCover !== null && daysOfCover <= 7)) {
      lowStockAlerts.push({
        productId,
        name: p.name,
        available: st.available,
        reserved: st.reserved,
        reorderLevel: st.reorderLevel,
        daysOfCover,
        risk: st.available === 0 ? "STOCK_OUT" : "LOW_STOCK",
      });

      const targetQty = Math.max(st.reorderLevel * 2, Math.ceil(velocity30 * 30));
      const suggestedReorderQty = Math.max(0, targetQty - st.available - qtyOnOrder);
      if (suggestedReorderQty > 0) {
        purchaseRecommendations.push({
          productId,
          name: p.name,
          available: st.available,
          reserved: st.reserved,
          qtyOnOrder,
          avgDailyDemand: round2(velocity30),
          suggestedReorderQty,
          estimatedCost: round2(suggestedReorderQty * Number(p.costPrice || 0)),
        });
      }
    } else if (st.available > 0 && (soldQty30d.get(productId) || 0) === 0) {
      deadStock.push({ productId, name: p.name, onHand: st.onHand, available: st.available });
    } else if (daysOfCover !== null && daysOfCover > 90) {
      overstock.push({ productId, name: p.name, available: st.available, daysOfCover });
    }
  }

  // Sales Forecasting (weighted recent run rate + honest confidence)
  const activeSaleDays = dailyRevenue.size;
  const avgDaily30 = salesLast30d / 30;
  const avgDaily7 = salesLast7d / 7;
  const blendedDaily = round2(avgDaily7 * 0.6 + avgDaily30 * 0.4);
  const confidence = activeSaleDays >= 20 ? "HIGH" : activeSaleDays >= 7 ? "MEDIUM" : "LOW";
  const weeklyGrowthPercent = salesPrev7d > 0 ? round2(((salesLast7d - salesPrev7d) / salesPrev7d) * 100) : null;
  const monthlyGrowthPercent = salesPrev30d > 0 ? round2(((salesLast30d - salesPrev30d) / salesPrev30d) * 100) : null;

  const result = {
    dataFreshnessAt: new Date().toISOString(),
    cached: false,
    entitlement,
    aiProviderStatus: aiCfg.status,
    salesIntelligence: {
      salesToday,
      salesLast7d,
      salesLast30d,
      weeklyGrowthPercent,
      monthlyGrowthPercent,
      totalOrders: sales.length,
      repeatCustomers: Array.from(custOrders.values()).filter((cnt) => cnt > 1).length,
      topSelling,
      slowMoving,
      categoryPerformance: Array.from(categoryPerf.entries()).map(([name, revenue]) => ({ name, revenue })).sort((a, b) => b.revenue - a.revenue),
      brandPerformance: Array.from(brandPerf.entries()).map(([name, revenue]) => ({ name, revenue })).sort((a, b) => b.revenue - a.revenue),
      branchComparison: Array.from(branchSalesMap.values()).sort((a, b) => b.revenue - a.revenue),
    },
    inventoryIntelligence: {
      lowStockAlerts: lowStockAlerts.sort((a, b) => a.available - b.available).slice(0, 15),
      deadStock: deadStock.slice(0, 15),
      overstock: overstock.slice(0, 15),
    },
    purchaseRecommendations: purchaseRecommendations.sort((a, b) => a.available - b.available).slice(0, 15),
    forecast: {
      forecast7d: round2(blendedDaily * 7),
      forecast30d: round2(blendedDaily * 30),
      blendedDailyRunRate: blendedDaily,
      activeHistoricalDays: activeSaleDays,
      confidence,
      note: "Forecast computed strictly from historical sales velocity. No purchase orders are created automatically.",
    },
  };

  pruneAiCache();
  globalForAi.__vvAiCache.set(scopeKey, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
  return result;
  })();

  if (!forceRefresh) {
    globalForAi.__vvAiInflight.set(scopeKey, workPromise);
  }
  try {
    return await workPromise;
  } finally {
    if (globalForAi.__vvAiInflight.get(scopeKey) === workPromise) {
      globalForAi.__vvAiInflight.delete(scopeKey);
    }
  }
}

function buildDeterministicAnswer(question, intel) {
  const q = String(question || "").toLowerCase();
  const si = intel.salesIntelligence;
  const ii = intel.inventoryIntelligence;

  if (q.includes("top") || q.includes("best")) {
    const list = si.topSelling.slice(0, 5).map((p, i) => `${i + 1}. ${p.name} (${p.qtySold} sold, ₹${p.revenue.toFixed(2)})`).join("\n");
    return list ? `Top-selling products from your actual sales records:\n${list}` : "No completed sales recorded yet.";
  }
  if (q.includes("low stock") || q.includes("out of stock") || q.includes("stock-out")) {
    const list = ii.lowStockAlerts.slice(0, 6).map((p) => `• ${p.name}: ${p.available} available (reorder level: ${p.reorderLevel})`).join("\n");
    return list ? `Products needing attention:\n${list}` : "No low-stock items detected right now.";
  }
  if (q.includes("branch") || q.includes("highest")) {
    const top = si.branchComparison[0];
    return top
      ? `Highest-performing branch: ${top.branchName} with ₹${top.revenue.toFixed(2)} across ${top.orders} orders.`
      : "No branch sales recorded yet.";
  }
  if (q.includes("growth") || q.includes("month") || q.includes("revenue")) {
    return `Last 30 days sales: ₹${si.salesLast30d.toFixed(2)} (today: ₹${si.salesToday.toFixed(2)}). Monthly growth vs prior 30d: ${si.monthlyGrowthPercent !== null ? `${si.monthlyGrowthPercent}%` : "Insufficient prior-month data"}.`;
  }
  if (q.includes("reorder") || q.includes("purchase")) {
    const list = intel.purchaseRecommendations.slice(0, 6).map((r) => `• ${r.name}: suggest reordering ${r.suggestedReorderQty} units (avail ${r.available}, on order ${r.qtyOnOrder})`).join("\n");
    return list ? `Suggested reorders (requires your manual approval before creating PO):\n${list}` : "All active products currently have sufficient stock.";
  }
  if (q.includes("not selling") || q.includes("slow") || q.includes("dead")) {
    const list = ii.deadStock.slice(0, 6).map((d) => `• ${d.name} (${d.available} units sitting in stock)`).join("\n");
    return list ? `Products with stock on hand and zero sales in last 30 days:\n${list}` : "No dead-stock products detected.";
  }

  return `Live snapshot (data as of ${new Date(intel.dataFreshnessAt).toLocaleString("en-IN")}): Today ₹${si.salesToday.toFixed(2)} | Last 30d ₹${si.salesLast30d.toFixed(2)} | ${ii.lowStockAlerts.length} low-stock alert(s) | ${intel.purchaseRecommendations.length} reorder suggestion(s) | 30d Forecast ₹${intel.forecast.forecast30d.toFixed(2)} (${intel.forecast.confidence} confidence).`;
}

export async function answerBusinessQuestion(session, question) {
  const businessId = session.business?.id;
  const cleanQ = String(question || "").trim();
  if (!cleanQ) return { ok: false, status: 422, message: "Enter a question." };
  if (cleanQ.length > 400) return { ok: false, status: 422, message: "Question must be 400 characters or fewer." };

  const intel = await buildBusinessIntelligence(businessId, {
    authorizedBranchIds: (session.authorizedBranches || []).map((b) => b.id),
  });

  const factualContext = JSON.stringify({
    salesToday: intel.salesIntelligence.salesToday,
    salesLast7d: intel.salesIntelligence.salesLast7d,
    salesLast30d: intel.salesIntelligence.salesLast30d,
    monthlyGrowthPercent: intel.salesIntelligence.monthlyGrowthPercent,
    topSelling: intel.salesIntelligence.topSelling.slice(0, 5),
    branchComparison: intel.salesIntelligence.branchComparison.slice(0, 5),
    lowStockAlerts: intel.inventoryIntelligence.lowStockAlerts.slice(0, 8),
    deadStock: intel.inventoryIntelligence.deadStock.slice(0, 6),
    purchaseRecommendations: intel.purchaseRecommendations.slice(0, 8),
    forecast: intel.forecast,
  });

  const llmRes = await callConfiguredAiProvider({
    systemPrompt:
      "You are the Vaniga Valagam retail analytics assistant. Answer concisely using ONLY the authorized JSON business metrics provided. Never invent numbers.",
    userPrompt: `Question: ${cleanQ}\nAuthorized Business Data: ${factualContext}`,
    maxOutputTokens: 384,
  });

  const answer = llmRes.ok ? llmRes.text : buildDeterministicAnswer(cleanQ, intel);
  const mode = llmRes.ok ? `LLM_${llmRes.provider}` : "DETERMINISTIC_DATA_ENGINE";

  // Log AI usage & failures
  executeAdminGraphql(
    `mutation LogAiUsage($actorUserId: UUID, $targetId: UUID!, $result: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        actorUserId: $actorUserId, action: "AI_QUERY", targetType: "AI_USAGE_LOG",
        targetId: $targetId, result: $result, summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      actorUserId: isValidUuid(session.user?.id) ? session.user.id : null,
      targetId: businessId,
      result: llmRes.ok ? "SUCCESS" : llmRes.status || "DATA_ENGINE",
      summary: `${mode}: ${cleanQ.slice(0, 120)}`,
      metadataJson: JSON.stringify({
        mode,
        provider: llmRes.provider || null,
        model: llmRes.model || null,
        totalTokens: llmRes.totalTokens || 0,
        latencyMs: llmRes.latencyMs || 0,
        error: llmRes.error || null,
      }),
    }
  ).catch(() => null);

  return {
    ok: true,
    question: cleanQ,
    answer,
    mode,
    providerStatus: llmRes.ok ? "LIVE_LLM" : llmRes.status,
    dataFreshnessAt: intel.dataFreshnessAt,
  };
}

export async function getSuperAdminAiOverview() {
  const [aiCfg, logsData, bizData] = await Promise.all([
    getGlobalAiConfig({ includeSecret: false }),
    executeAdminGraphql(
      `query { platformAuditLogs(where: { targetType: { eq: "AI_USAGE_LOG" } }, orderBy: [{ createdAt: DESC }], limit: 200) { id targetId result summary metadataJson createdAt } }`,
      {}
    ),
    executeAdminGraphql(`query { businesses { id name status } }`, {}),
  ]);

  const bizMap = new Map((bizData?.businesses || []).map((b) => [b.id, b.name]));
  const logs = (logsData?.platformAuditLogs || []).map((r) => {
    let m = {};
    try { m = JSON.parse(r.metadataJson || "{}"); } catch { m = {}; }
    return {
      id: r.id,
      businessId: r.targetId,
      businessName: bizMap.get(r.targetId) || "Business",
      result: r.result,
      mode: m.mode || "",
      totalTokens: Number(m.totalTokens || 0),
      latencyMs: Number(m.latencyMs || 0),
      error: m.error || null,
      summary: r.summary,
      createdAt: r.createdAt,
    };
  });

  return {
    config: aiCfg.config,
    status: aiCfg.status,
    totals: {
      totalQueries: logs.length,
      totalTokens: logs.reduce((s, l) => s + l.totalTokens, 0),
      failures: logs.filter((l) => l.result === "FAILED").length,
      llmQueries: logs.filter((l) => String(l.mode).startsWith("LLM_")).length,
    },
    recentLogs: logs.slice(0, 50),
  };
}
