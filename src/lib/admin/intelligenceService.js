import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { formatPlanName } from "@/lib/subscription/formatPlanName";

const Q_INTEL_BASE = `
  query GetIntelligenceBase {
    businesses { id name slug businessType city state country status isActive createdAt updatedAt }
    branches { id businessId name city state country isActive createdAt }
    userProfiles { id isActive lastLoginAt createdAt }
    businessSubscriptions { id businessId planCode billingCycle status startsAt endsAt trialEndsAt cancelledAt createdAt business { id name } }
    subscriptionPlans { code name price annualPrice }
    products { id businessId isActive }
    inventoryItems { id businessId quantityOnHand }
    onlineShops { id businessId deliveryConfigJson }
    platformAuditLogs(orderBy: [{ createdAt: DESC }], limit: 300) { id action targetType createdAt }
    platformApiMetrics(orderBy: [{ createdAt: DESC }], limit: 300) { id endpoint isError createdAt }
  }
`;

function parseJsonSafe(raw) {
  if (!raw || typeof raw !== "string") return {};
  try { return JSON.parse(raw) || {}; } catch { return {}; }
}

function inDateRange(iso, fromDate, toDate) {
  if (!iso) return true;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return false;
  if (fromDate && ms < new Date(`${fromDate}T00:00:00.000Z`).getTime()) return false;
  if (toDate && ms > new Date(`${toDate}T23:59:59.999Z`).getTime()) return false;
  return true;
}

export async function getBusinessAnalytics({ fromDate = "", toDate = "" } = {}) {
  const data = await executeAdminGraphql(Q_INTEL_BASE, {});
  const allBiz = (data?.businesses || []).filter((b) => b.status !== "ARCHIVED");
  const filteredBiz = allBiz.filter((b) => inDateRange(b.createdAt, fromDate, toDate));
  const filteredBranches = (data?.branches || []).filter((b) => inDateRange(b.createdAt, fromDate, toDate));

  const growthMap = new Map();
  for (const b of filteredBiz) {
    const month = String(b.createdAt || "").slice(0, 7) || "Unknown";
    if (!growthMap.has(month)) growthMap.set(month, { period: month, businesses: 0, branches: 0 });
    growthMap.get(month).businesses += 1;
  }
  for (const br of filteredBranches) {
    const month = String(br.createdAt || "").slice(0, 7) || "Unknown";
    if (!growthMap.has(month)) growthMap.set(month, { period: month, businesses: 0, branches: 0 });
    growthMap.get(month).branches += 1;
  }

  const catMap = new Map();
  for (const b of filteredBiz) {
    const cat = b.businessType || "Uncategorized";
    catMap.set(cat, (catMap.get(cat) || 0) + 1);
  }

  return {
    summary: {
      total: filteredBiz.length,
      active: filteredBiz.filter((b) => b.status === "ACTIVE").length,
      suspended: filteredBiz.filter((b) => ["SUSPENDED", "BLOCKED"].includes(b.status)).length,
      inactive: filteredBiz.filter((b) => !b.isActive && b.status !== "SUSPENDED").length,
      branchesAdded: filteredBranches.length,
    },
    growthTrend: Array.from(growthMap.values()).sort((a, b) => a.period.localeCompare(b.period)),
    byCategory: Array.from(catMap.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
  };
}

export async function getPlatformUsageAnalytics({ planCode = "ALL" } = {}) {
  const data = await executeAdminGraphql(Q_INTEL_BASE, {});
  const subs = [...(data?.businessSubscriptions || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const planByBiz = new Map();
  for (const s of subs) if (!planByBiz.has(s.businessId)) planByBiz.set(s.businessId, s.planCode);

  const bizIds = new Set(
    (data?.businesses || [])
      .filter((b) => b.status !== "ARCHIVED" && (planCode === "ALL" || (planByBiz.get(b.id) || "FREE") === planCode))
      .map((b) => b.id)
  );

  const branches = (data?.branches || []).filter((b) => bizIds.has(b.businessId));
  const products = (data?.products || []).filter((p) => bizIds.has(p.businessId));
  const inventory = (data?.inventoryItems || []).filter((i) => bizIds.has(i.businessId));
  const totalUnits = inventory.reduce((a, i) => a + Number(i.quantityOnHand || 0), 0);

  return {
    summary: {
      businesses: bizIds.size,
      users: (data?.userProfiles || []).length,
      branches: branches.length,
      activeProducts: products.filter((p) => p.isActive).length,
      inventoryRecords: inventory.length,
      inventoryUnits: totalUnits,
      apiCallsTracked: (data?.platformApiMetrics || []).length,
    },
    plans: (data?.subscriptionPlans || []).map((p) => ({ code: p.code, name: p.name })),
  };
}

export async function getChurnAnalytics() {
  const data = await executeAdminGraphql(Q_INTEL_BASE, {});
  const subs = [...(data?.businessSubscriptions || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const actualCancelled = subs.filter((s) => s.status === "CANCELLED");
  const actualExpired = subs.filter((s) => s.status === "EXPIRED");

  const monthMap = new Map();
  for (const s of [...actualCancelled, ...actualExpired]) {
    const m = String(s.cancelledAt || s.endsAt || s.createdAt || "").slice(0, 7) || "Unknown";
    if (!monthMap.has(m)) monthMap.set(m, { period: m, cancelled: 0, expired: 0 });
    if (s.status === "CANCELLED") monthMap.get(m).cancelled += 1;
    else monthMap.get(m).expired += 1;
  }

  // Transparent rule-based inactivity risk indicators (NO fabricated AI probabilities!)
  const nowMs = Date.now();
  const riskIndicators = (data?.businesses || [])
    .filter((b) => b.status === "ACTIVE")
    .map((b) => {
      const daysIdle = Math.floor((nowMs - new Date(b.updatedAt || b.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      const sub = subs.find((s) => s.businessId === b.id);
      const reasons = [];
      if (daysIdle >= 30) reasons.push(`Inactive for ${daysIdle}d`);
      if (sub?.endsAt) {
        const daysLeft = Math.floor((new Date(sub.endsAt).getTime() - nowMs) / (1000 * 60 * 60 * 24));
        if (daysLeft >= 0 && daysLeft <= 7) reasons.push(`Expires in ${daysLeft}d`);
      }
      return reasons.length > 0 ? { businessId: b.id, businessName: b.name, planCode: sub?.planCode || "FREE", reasons } : null;
    })
    .filter(Boolean);

  return {
    summary: {
      actualCancelledCount: actualCancelled.length,
      actualExpiredCount: actualExpired.length,
      ruleBasedAtRiskCount: riskIndicators.length,
    },
    trend: Array.from(monthMap.values()).sort((a, b) => a.period.localeCompare(b.period)),
    actualChurned: [...actualCancelled, ...actualExpired].slice(0, 50).map((s) => ({
      id: s.id, businessName: s.business?.name || "-", planCode: s.planCode, status: s.status, date: s.cancelledAt || s.endsAt || s.createdAt,
    })),
    riskIndicators,
    disclaimer: "Actual cancellations/expirations are sourced directly from subscription records. Risk indicators use transparent rule-based inactivity/expiry thresholds (not AI predictions).",
  };
}

export async function getRenewalForecast({ days = 90 } = {}) {
  const data = await executeAdminGraphql(Q_INTEL_BASE, {});
  const planMap = new Map((data?.subscriptionPlans || []).map((p) => [p.code, p]));
  const subs = [...(data?.businessSubscriptions || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const latestByBiz = new Map();
  for (const s of subs) if (!latestByBiz.has(s.businessId)) latestByBiz.set(s.businessId, s);

  const nowMs = Date.now();
  const windowMs = nowMs + Math.max(7, Math.min(365, Number(days) || 90)) * 24 * 60 * 60 * 1000;

  let forecastedRevenue = 0;
  const upcoming = [];
  const expired = [];

  for (const s of latestByBiz.values()) {
    const plan = planMap.get(s.planCode);
    const estPrice = s.billingCycle === "ANNUAL" || s.billingCycle === "YEARLY"
      ? Number(plan?.annualPrice || 0)
      : Number(plan?.price || 0);
    const endMs = s.endsAt ? new Date(s.endsAt).getTime() : null;

    if (s.status === "EXPIRED" || (endMs !== null && endMs < nowMs)) {
      expired.push({ id: s.id, businessName: s.business?.name || "-", planName: formatPlanName(s.planCode), billingCycle: s.billingCycle, endsAt: s.endsAt, expectedAmount: estPrice });
    } else if (endMs !== null && endMs >= nowMs && endMs <= windowMs && ["ACTIVE", "TRIAL"].includes(s.status)) {
      forecastedRevenue += estPrice;
      upcoming.push({ id: s.id, businessName: s.business?.name || "-", planName: formatPlanName(s.planCode), billingCycle: s.billingCycle, endsAt: s.endsAt, expectedAmount: estPrice, status: s.status });
    }
  }

  return {
    windowDays: Math.max(7, Math.min(365, Number(days) || 90)),
    summary: {
      upcomingCount: upcoming.length,
      expiredCount: expired.length,
      forecastedRevenue: Number(forecastedRevenue.toFixed(2)),
    },
    upcoming: upcoming.sort((a, b) => String(a.endsAt || "").localeCompare(String(b.endsAt || ""))),
    expired,
    disclaimer: "Forecasted revenue is an estimate based on current active plan catalog pricing and upcoming renewal dates. It is separate from collected revenue.",
  };
}

export async function getGeographicAnalytics({ category = "ALL", status = "ALL" } = {}) {
  const data = await executeAdminGraphql(Q_INTEL_BASE, {});
  const shopsByBiz = new Map();
  for (const sh of data?.onlineShops || []) {
    const cfg = parseJsonSafe(sh.deliveryConfigJson);
    if (cfg.branchCoordinates && typeof cfg.branchCoordinates === "object") {
      shopsByBiz.set(sh.businessId, cfg.branchCoordinates);
    }
  }

  const allBiz = (data?.businesses || []).filter((b) => b.status !== "ARCHIVED");
  const categories = Array.from(new Set(allBiz.map((b) => b.businessType).filter(Boolean))).sort();
  const filteredBiz = allBiz.filter((b) =>
    (category === "ALL" || b.businessType === category) &&
    (status === "ALL" || b.status === status)
  );
  const bizMap = new Map(filteredBiz.map((b) => [b.id, b]));

  const cityMap = new Map();
  const stateMap = new Map();
  for (const b of filteredBiz) {
    const city = b.city || "Unknown";
    const state = b.state || "Unknown";
    const key = `${city}, ${state}`;
    cityMap.set(key, (cityMap.get(key) || 0) + 1);
    stateMap.set(state, (stateMap.get(state) || 0) + 1);
  }

  const pins = [];
  for (const br of data?.branches || []) {
    const biz = bizMap.get(br.businessId);
    if (!biz) continue;
    const coord = shopsByBiz.get(br.businessId)?.[br.id];
    if (coord && Number.isFinite(Number(coord.lat)) && Number.isFinite(Number(coord.lng))) {
      pins.push({
        branchId: br.id,
        branchName: br.name,
        businessName: biz.name,
        category: biz.businessType || "General",
        city: br.city,
        state: br.state,
        status: biz.status,
        lat: Number(coord.lat),
        lng: Number(coord.lng),
      });
    }
  }

  return {
    summary: {
      totalBusinesses: filteredBiz.length,
      mappedBranches: pins.length,
      uniqueCities: cityMap.size,
      uniqueStates: stateMap.size,
    },
    categories,
    byCity: Array.from(cityMap.entries()).map(([location, count]) => ({ location, count })).sort((a, b) => b.count - a.count),
    byState: Array.from(stateMap.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    pins,
  };
}

export async function getPlatformActivityInsights() {
  const data = await executeAdminGraphql(Q_INTEL_BASE, {});
  const loginsByDay = new Map();
  for (const u of data?.userProfiles || []) {
    if (!u.lastLoginAt) continue;
    const d = String(u.lastLoginAt).slice(0, 10);
    loginsByDay.set(d, (loginsByDay.get(d) || 0) + 1);
  }
  const moduleCounts = new Map();
  for (const a of data?.platformAuditLogs || []) {
    const mod = a.targetType || "SYSTEM";
    moduleCounts.set(mod, (moduleCounts.get(mod) || 0) + 1);
  }
  return {
    summary: {
      totalUsers: (data?.userProfiles || []).length,
      usersWithLogins: (data?.userProfiles || []).filter((u) => u.lastLoginAt).length,
      auditEventsTracked: (data?.platformAuditLogs || []).length,
      apiRequestsTracked: (data?.platformApiMetrics || []).length,
    },
    loginTrend: Array.from(loginsByDay.entries()).map(([label, logins]) => ({ label, logins })).sort((a, b) => a.label.localeCompare(b.label)),
    topModules: Array.from(moduleCounts.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
  };
}
