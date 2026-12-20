import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  getBusinessAnalytics,
  getChurnAnalytics,
  getGeographicAnalytics,
  getPlatformActivityInsights,
  getPlatformUsageAnalytics,
  getRenewalForecast,
} from "@/lib/admin/intelligenceService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("INTELLIGENCE", "/api/v1/admin/intelligence", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    const { searchParams } = new URL(request.url);
    const mod = String(searchParams.get("module") || "BUSINESS").toUpperCase();
    if (mod === "BUSINESS") return apiSuccess(await getBusinessAnalytics({ fromDate: searchParams.get("fromDate") || "", toDate: searchParams.get("toDate") || "" }));
    if (mod === "USAGE") return apiSuccess(await getPlatformUsageAnalytics({ planCode: searchParams.get("planCode") || "ALL" }));
    if (mod === "CHURN") return apiSuccess(await getChurnAnalytics());
    if (mod === "RENEWALS") return apiSuccess(await getRenewalForecast({ days: Number(searchParams.get("days") || 90) }));
    if (mod === "GEO") return apiSuccess(await getGeographicAnalytics({ category: searchParams.get("category") || "ALL", status: searchParams.get("status") || "ALL" }));
    if (mod === "ACTIVITY") return apiSuccess(await getPlatformActivityInsights());
    return apiError("VALIDATION_ERROR", "Unsupported intelligence module.", 422);
  } catch (err) {
    console.error("GET /api/v1/admin/intelligence failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load analytics data.", 500);
  }
});
