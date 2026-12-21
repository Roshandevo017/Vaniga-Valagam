import { hasPermission } from "@/lib/auth/rbac";
import { resolveEffectiveBranchScope } from "@/lib/auth/session";
import { buildBusinessIntelligence } from "@/lib/ai/intelligence";
import { getAiContentStudioOverview } from "@/lib/ai/contentGenerator";
import { getKhataOverview, getKhataPermissionsForSession } from "@/lib/khata/service";
import { getBusinessPickupOverview, getPickupPermissionsForSession } from "@/lib/pickup/service";
import { getOfferAndLoyaltyPermissions, listLoyaltyDataForBusiness } from "@/lib/loyalty/service";
import { getRewardsHubOverview } from "@/lib/loyalty/rewards";
import { buildFinancialDashboard, getAccountingPermissions } from "@/lib/accounting/service";
import { getHrDashboardOverview, getHrPermissions } from "@/lib/hr/service";
import { getBusinessMessagingOverview } from "@/lib/messaging/engine";
import { getB2bOverview, getB2bPermissions } from "@/lib/b2b/service";
import { getPartnerDashboard } from "@/lib/partner/service";
import { redactSensitiveData } from "@/lib/ai/redact";

const EXTRA_BLOCKED_KEYS = ["bankDetails", "accountNumber", "ifsc", "upiId", "apiKeyMasked"];

function assertBusinessSession(session) {
  if (!session?.authenticated || !session.business?.id) {
    const err = new Error("Authenticated business context required.");
    err.code = "FORBIDDEN";
    err.status = 403;
    throw err;
  }
  const scope = resolveEffectiveBranchScope(session);
  if (!scope.ok) {
    const err = new Error(scope.message || "Branch scope authorization failed.");
    err.code = "FORBIDDEN";
    err.status = 403;
    throw err;
  }
  return { businessId: session.business.id, branchScope: scope };
}

export const BUSINESS_TOOL_NAMES = [
  "sales_inventory_intelligence",
  "khata_summary",
  "pickup_reservations",
  "loyalty_wallet",
  "accounting_summary",
  "hr_summary",
  "messaging_status",
  "b2b_summary",
  "partner_summary",
  "ai_content_drafts",
];

/**
 * Allow-listed READ-ONLY Business Owner / Staff tools.
 * Every tool enforces tenant isolation, branch scope, and existing RBAC permission helpers.
 */
export const BUSINESS_TOOLS = {
  async sales_inventory_intelligence(session) {
    const { businessId, branchScope } = assertBusinessSession(session);
    const perms = session.user?.permissions || [];
    if (!hasPermission(perms, "reports:read") && !hasPermission(perms, "inventory:read")) {
      return { denied: true, reason: "Missing reports:read or inventory:read permission." };
    }
    const intel = await buildBusinessIntelligence(businessId, {
      authorizedBranchIds: branchScope.authorizedBranchIds,
    });
    const canSeeSalesTotals = hasPermission(perms, "reports:read");
    return redactSensitiveData({
      dataFreshnessAt: intel.dataFreshnessAt,
      branchScope: branchScope.branchScope,
      ...(canSeeSalesTotals
        ? {
            salesIntelligence: {
              salesToday: intel.salesIntelligence.salesToday,
              salesLast7d: intel.salesIntelligence.salesLast7d,
              salesLast30d: intel.salesIntelligence.salesLast30d,
              weeklyGrowthPercent: intel.salesIntelligence.weeklyGrowthPercent,
              monthlyGrowthPercent: intel.salesIntelligence.monthlyGrowthPercent,
              totalOrders: intel.salesIntelligence.totalOrders,
              repeatCustomers: intel.salesIntelligence.repeatCustomers,
              topSelling: intel.salesIntelligence.topSelling.slice(0, 6),
              branchComparison: intel.salesIntelligence.branchComparison.slice(0, 6),
            },
            forecast: intel.forecast,
          }
        : {}),
      inventoryIntelligence: {
        lowStockAlerts: intel.inventoryIntelligence.lowStockAlerts.slice(0, 10),
        deadStock: intel.inventoryIntelligence.deadStock.slice(0, 6),
        overstock: intel.inventoryIntelligence.overstock.slice(0, 6),
      },
      purchaseRecommendations: canSeeSalesTotals
        ? intel.purchaseRecommendations.slice(0, 8)
        : intel.purchaseRecommendations.slice(0, 8).map(({ estimatedCost, ...rest }) => rest),
    });
  },

  async khata_summary(session) {
    const { businessId } = assertBusinessSession(session);
    const perms = getKhataPermissionsForSession(session);
    if (!perms.canView) return { denied: true, reason: "Digital Khata view permission required." };
    const overview = await getKhataOverview(businessId);
    return redactSensitiveData({
      totals: overview?.totals || overview?.summary || null,
      overdueCount: Array.isArray(overview?.overdueAccounts) ? overview.overdueAccounts.length : null,
      topOverdue: (overview?.overdueAccounts || []).slice(0, 5).map((a) => ({
        customerName: a.customerName || a.name,
        outstandingBalance: a.outstandingBalance ?? a.balance,
      })),
    });
  },

  async pickup_reservations(session) {
    const { businessId, branchScope } = assertBusinessSession(session);
    const perms = getPickupPermissionsForSession(session);
    if (!perms.canOperate) return { denied: true, reason: "Store pickup permission required." };
    const overview = await getBusinessPickupOverview(businessId);
    const allowedBranches = new Set(branchScope.authorizedBranchIds || []);
    const reservations = (overview?.reservations || []).filter(
      (r) => !allowedBranches.size || !r.branchId || allowedBranches.has(r.branchId)
    );
    return redactSensitiveData({
      totals: overview?.totals || overview?.summary || null,
      visibleReservationCount: reservations.length,
      recentStatuses: reservations.slice(0, 8).map((r) => ({
        code: r.reservationCode || r.code,
        status: r.status,
        branchName: r.branchName || null,
        expiresAt: r.expiresAt || null,
      })),
    });
  },

  async loyalty_wallet(session) {
    const { businessId } = assertBusinessSession(session);
    const perms = getOfferAndLoyaltyPermissions(session);
    if (!perms.canView) return { denied: true, reason: "Loyalty view permission required." };
    const [loyalty, rewards] = await Promise.all([
      listLoyaltyDataForBusiness(businessId).catch(() => null),
      getRewardsHubOverview(businessId).catch(() => null),
    ]);
    return redactSensitiveData({
      loyaltyConfig: loyalty?.config
        ? {
            isEnabled: loyalty.config.isEnabled,
            pointsPerCurrency: loyalty.config.pointsPerCurrency,
            redemptionValue: loyalty.config.redemptionValue,
          }
        : null,
      recentTransactionCount: Array.isArray(loyalty?.transactions) ? loyalty.transactions.length : 0,
      rewardsSummary: rewards?.totals || rewards?.summary || null,
    });
  },

  async accounting_summary(session) {
    const { businessId } = assertBusinessSession(session);
    const perms = getAccountingPermissions(session);
    if (!perms.canView) return { denied: true, reason: "Accounting & ERP view permission required." };
    const dash = await buildFinancialDashboard(businessId);
    return redactSensitiveData(
      {
        summary: dash?.summary || dash?.totals || null,
        profitAndLoss: dash?.profitAndLoss || null,
        journalCount: Array.isArray(dash?.journals) ? dash.journals.length : null,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async hr_summary(session) {
    assertBusinessSession(session);
    const perms = getHrPermissions(session);
    const overview = await getHrDashboardOverview(session);
    // Strict salary restriction: only Owner/Admin (canViewSalaries) may see payroll/salary numbers.
    const blocked = perms.canViewSalaries
      ? EXTRA_BLOCKED_KEYS
      : [...EXTRA_BLOCKED_KEYS, "salary", "salaries", "payroll", "netPay", "grossPay", "basicSalary", "allowances", "deductions", "salaryStructures"];

    return redactSensitiveData(
      {
        canViewSalaries: Boolean(perms.canViewSalaries),
        shiftCount: Array.isArray(overview?.shifts) ? overview.shifts.length : 0,
        attendanceTodayCount: Array.isArray(overview?.attendance) ? overview.attendance.length : 0,
        pendingLeavesCount: (overview?.leaves || []).filter((l) => l.status === "PENDING").length,
        ...(perms.canViewSalaries
          ? {
              payrollCount: Array.isArray(overview?.payrolls) ? overview.payrolls.length : 0,
            }
          : {}),
      },
      { extraBlockedKeys: blocked }
    );
  },

  async messaging_status(session) {
    const { businessId } = assertBusinessSession(session);
    const perms = session.user?.permissions || [];
    if (!hasPermission(perms, "business:read") && !hasPermission(perms, "reports:read")) {
      return { denied: true, reason: "Business read permission required for messaging status." };
    }
    const overview = await getBusinessMessagingOverview(businessId);
    return redactSensitiveData(
      {
        entitlement: overview?.entitlement || null,
        stats: overview?.stats || null,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async b2b_summary(session) {
    const { businessId } = assertBusinessSession(session);
    const perms = getB2bPermissions(session);
    if (!perms.canView) return { denied: true, reason: "B2B Wholesale view permission required." };
    const overview = await getB2bOverview(businessId);
    return redactSensitiveData({
      dealerCount: Array.isArray(overview?.dealers) ? overview.dealers.length : 0,
      quotationCount: Array.isArray(overview?.quotations) ? overview.quotations.length : 0,
      orderCount: Array.isArray(overview?.orders) ? overview.orders.length : 0,
      summary: overview?.totals || overview?.summary || null,
    });
  },

  async partner_summary(session) {
    assertBusinessSession(session);
    const partner = await getPartnerDashboard(session.user.id);
    if (!partner?.partner) {
      return { enrolled: false };
    }
    return redactSensitiveData(
      {
        enrolled: true,
        status: partner.partner.status,
        referralCode: partner.partner.referralCode,
        referralCount: Array.isArray(partner.referrals) ? partner.referrals.length : 0,
        totals: partner.totals || null,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async ai_content_drafts(session) {
    const { businessId } = assertBusinessSession(session);
    const perms = session.user?.permissions || [];
    if (!hasPermission(perms, "inventory:write") && !hasPermission(perms, "store:settings:manage")) {
      return { denied: true, reason: "Content management permission required." };
    }
    const overview = await getAiContentStudioOverview(businessId);
    const drafts = overview?.drafts || [];
    return redactSensitiveData({
      totalDrafts: drafts.length,
      draftCount: drafts.filter((d) => d.status === "DRAFT").length,
      approvedCount: drafts.filter((d) => d.status === "APPROVED").length,
      rejectedCount: drafts.filter((d) => d.status === "REJECTED").length,
    });
  },
};

export function selectBusinessTools(message) {
  const q = String(message || "").toLowerCase();
  const picked = new Set();

  if (/(sale|pos|revenue|product|stock|inventory|low stock|reorder|branch|supplier|purchase|forecast|top|best|slow|dead|விற்பனை|இருப்பு|பொருள்)/.test(q)) {
    picked.add("sales_inventory_intelligence");
  }
  if (/(khata|credit|udhar|due|overdue|ledger|கடன்|கணக்கு)/.test(q)) {
    picked.add("khata_summary");
  }
  if (/(pickup|reserv|hold|collect|பிக்அப்|முன்பதிவு)/.test(q)) {
    picked.add("pickup_reservations");
  }
  if (/(loyalty|point|wallet|reward|gift card|referral|offer|புள்ளி|வாலட்)/.test(q)) {
    picked.add("loyalty_wallet");
  }
  if (/(accounting|erp|journal|profit|loss|balance sheet|tally|zoho|gst|கணக்கியல்)/.test(q)) {
    picked.add("accounting_summary");
  }
  if (/(hr|shift|attendance|leave|salary|payroll|cash drawer|சம்பளம்|வருகை)/.test(q)) {
    picked.add("hr_summary");
  }
  if (/(whatsapp|sms|message|notification|alert)/.test(q)) {
    picked.add("messaging_status");
  }
  if (/(b2b|wholesale|dealer|quotation|bulk|மொத்த)/.test(q)) {
    picked.add("b2b_summary");
  }
  if (/(partner|reseller|commission|payout)/.test(q)) {
    picked.add("partner_summary");
  }
  if (/(content|draft|seo|banner|language|translate)/.test(q)) {
    picked.add("ai_content_drafts");
  }

  if (picked.size === 0) {
    picked.add("sales_inventory_intelligence");
  }
  return Array.from(picked).filter((name) => BUSINESS_TOOL_NAMES.includes(name));
}

export async function runBusinessTools(session, toolNames = []) {
  assertBusinessSession(session);
  const results = {};
  for (const name of toolNames) {
    const fn = BUSINESS_TOOLS[name];
    if (!fn) continue;
    try {
      results[name] = await fn(session);
    } catch (err) {
      results[name] = { unavailable: true, reason: err?.code || "FETCH_FAILED" };
    }
  }
  return results;
}
