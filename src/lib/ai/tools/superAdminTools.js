import { USER_ROLES } from "@/lib/auth/rbac";
import { getPlatformOverview, listPlatformBusinesses, listPlatformPlans } from "@/lib/admin/service";
import { getRevenueAnalytics } from "@/lib/admin/financialService";
import { getSystemHealthMonitor } from "@/lib/admin/monitoringService";
import { getSuperAdminAiOverview } from "@/lib/ai/intelligence";
import { getSuperAdminMessagingOverview } from "@/lib/messaging/engine";
import { getSuperAdminKhataOverview } from "@/lib/khata/service";
import { getSuperAdminPickupOverview } from "@/lib/pickup/service";
import { getSuperAdminRewardsOverview } from "@/lib/loyalty/rewards";
import { getSuperAdminAccountingOverview } from "@/lib/accounting/service";
import { getSuperAdminHrOverview } from "@/lib/hr/service";
import { getSuperAdminB2bOverview } from "@/lib/b2b/service";
import { getSuperAdminPartnersOverview } from "@/lib/partner/service";
import { redactSensitiveData } from "@/lib/ai/redact";

/**
 * Strictly asserts verified SUPER_ADMIN role before executing any platform tool.
 */
function assertSuperAdmin(session) {
  if (!session?.authenticated || session.user?.role !== USER_ROLES.SUPER_ADMIN) {
    const err = new Error("Super Admin authorization required.");
    err.code = "FORBIDDEN";
    err.status = 403;
    throw err;
  }
}

export const SUPER_ADMIN_TOOL_NAMES = [
  "platform_overview",
  "businesses_summary",
  "subscriptions_revenue",
  "ai_usage",
  "messaging_status",
  "module_monitors",
  "partners_summary",
  "system_health",
];

const EXTRA_BLOCKED_KEYS = ["bankDetails", "accountNumber", "ifsc", "email", "phone", "ownerEmail", "apiKeyMasked"];

/**
 * Allow-listed READ-ONLY Super Admin tools.
 * Never returns secrets, API keys, passwords, bank details, or raw credentials.
 */
export const SUPER_ADMIN_TOOLS = {
  async platform_overview(session) {
    assertSuperAdmin(session);
    const data = await getPlatformOverview();
    return redactSensitiveData(
      {
        summary: data?.summary || data?.totals || data?.kpis || null,
        subscriptionBreakdown: data?.subscriptionBreakdown || null,
        recentBusinessCount: Array.isArray(data?.recentBusinesses) ? data.recentBusinesses.length : 0,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async businesses_summary(session) {
    assertSuperAdmin(session);
    const [list, plans] = await Promise.all([
      listPlatformBusinesses({ page: 1, pageSize: 20 }),
      listPlatformPlans(),
    ]);
    const businesses = (list?.businesses || list?.items || []).slice(0, 20).map((b) => ({
      id: b.id,
      name: b.name,
      status: b.status,
      planCode: b.planCode || b.subscription?.planCode || null,
      branchCount: b.branchCount ?? null,
    }));
    return redactSensitiveData(
      {
        totalBusinesses: list?.total ?? list?.pagination?.total ?? businesses.length,
        activePlans: (plans?.plans || plans || []).slice(0, 12).map((p) => ({
          code: p.code || p.planCode,
          name: p.name,
          isActive: p.isActive,
        })),
        sampleBusinesses: businesses,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async subscriptions_revenue(session) {
    assertSuperAdmin(session);
    const rev = await getRevenueAnalytics({});
    return redactSensitiveData(
      {
        summary: rev?.summary || rev?.totals || rev?.metrics || null,
        byPlan: Array.isArray(rev?.byPlan) ? rev.byPlan.slice(0, 10) : null,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async ai_usage(session) {
    assertSuperAdmin(session);
    const ai = await getSuperAdminAiOverview();
    return redactSensitiveData(
      {
        providerConfigured: Boolean(ai?.status?.configured),
        provider: ai?.status?.provider || "NONE",
        model: ai?.status?.model || null,
        keySource: ai?.status?.keySource || null,
        totals: ai?.totals || {},
        recentErrorCount: (ai?.recentLogs || []).filter((l) => l.result === "FAILED").length,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async messaging_status(session) {
    assertSuperAdmin(session);
    const msg = await getSuperAdminMessagingOverview();
    return redactSensitiveData(
      {
        stats: msg?.stats || msg?.totals || null,
        whatsappConfigured: Boolean(msg?.config?.whatsapp?.configured ?? msg?.status?.whatsappConfigured),
        smsConfigured: Boolean(msg?.config?.sms?.configured ?? msg?.status?.smsConfigured),
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async module_monitors(session) {
    assertSuperAdmin(session);
    const [khata, pickup, rewards, accounting, hr, b2b] = await Promise.all([
      getSuperAdminKhataOverview().catch(() => null),
      getSuperAdminPickupOverview().catch(() => null),
      getSuperAdminRewardsOverview().catch(() => null),
      getSuperAdminAccountingOverview().catch(() => null),
      getSuperAdminHrOverview().catch(() => null),
      getSuperAdminB2bOverview().catch(() => null),
    ]);
    return redactSensitiveData(
      {
        khata: khata?.totals || khata?.summary || null,
        pickup: pickup?.totals || pickup?.summary || null,
        loyalty: rewards?.totals || rewards?.summary || null,
        accounting: accounting?.totals || accounting?.summary || null,
        hr: hr?.totals || hr?.summary || null,
        b2b: b2b?.totals || b2b?.summary || null,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async partners_summary(session) {
    assertSuperAdmin(session);
    const partners = await getSuperAdminPartnersOverview();
    return redactSensitiveData(
      {
        totals: partners?.totals || partners?.summary || null,
        partnerCount: Array.isArray(partners?.partners) ? partners.partners.length : 0,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },

  async system_health(session) {
    assertSuperAdmin(session);
    const health = await getSystemHealthMonitor(session, { recordSnapshot: false });
    return redactSensitiveData(
      {
        status: health?.status || health?.overallStatus || null,
        checks: health?.checks || null,
        metrics: health?.metrics || null,
      },
      { extraBlockedKeys: EXTRA_BLOCKED_KEYS }
    );
  },
};

/**
 * Selects only the minimum relevant allow-listed tools for a Super Admin question.
 */
export function selectSuperAdminTools(message) {
  const q = String(message || "").toLowerCase();
  const picked = new Set();

  if (/(business|tenant|register|onboard|plan)/.test(q)) picked.add("businesses_summary");
  if (/(revenue|mrr|arr|subscription|billing|payment|income|வருவாய்|சந்தா)/.test(q)) picked.add("subscriptions_revenue");
  if (/(ai|gemini|token|model|llm|quota)/.test(q)) picked.add("ai_usage");
  if (/(whatsapp|sms|message|notification|dispatch)/.test(q)) picked.add("messaging_status");
  if (/(khata|pickup|reservation|loyalty|wallet|accounting|hr|payroll|b2b|wholesale|module)/.test(q)) picked.add("module_monitors");
  if (/(partner|reseller|commission|referral|payout)/.test(q)) picked.add("partners_summary");
  if (/(health|uptime|error|latency|status|monitor)/.test(q)) picked.add("system_health");

  if (picked.size === 0) {
    picked.add("platform_overview");
    picked.add("ai_usage");
  }
  return Array.from(picked).filter((name) => SUPER_ADMIN_TOOL_NAMES.includes(name));
}

export async function runSuperAdminTools(session, toolNames = []) {
  assertSuperAdmin(session);
  const results = {};
  for (const name of toolNames) {
    const fn = SUPER_ADMIN_TOOLS[name];
    if (!fn) continue;
    try {
      results[name] = await fn(session);
    } catch (err) {
      results[name] = { unavailable: true, reason: err?.code || "FETCH_FAILED" };
    }
  }
  return results;
}
