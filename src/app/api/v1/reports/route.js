import { validDateRange } from "@/lib/reports/validation";
import { NextResponse } from "next/server";
import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import {
  buildReportCsv,
  generateBusinessReports,
  getReportPermissionsForSession,
} from "@/lib/reports/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getReportPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view reports.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    if (!validDateRange(searchParams.get("fromDate"), searchParams.get("toDate"))) {
      return apiError("VALIDATION_ERROR", "Choose a valid date range.", 422);
    }
    if (!["json", "csv"].includes((searchParams.get("format") || "json").toLowerCase()) ||
        !["sales", "online", "inventory", "purchases", "expenses", "financial"].includes((searchParams.get("section") || "sales").toLowerCase())) {
      return apiError("VALIDATION_ERROR", "Invalid report format or section.", 422);
    }
    const scope = resolveEffectiveBranchScope(session, searchParams.get("branchId"));
    if (!scope.ok) {
      return apiError(scope.code, scope.message, scope.status);
    }

    const report = await generateBusinessReports(session.business.id, {
      fromDate: searchParams.get("fromDate") || "",
      channel: searchParams.get("channel") || "all",
      toDate: searchParams.get("toDate") || "",
      branchId: scope.branchId || "all",
      categoryId: searchParams.get("categoryId") || "all",
      productId: searchParams.get("productId") || "all",
      restrictToAuthorized: scope.restrictToAuthorized,
      authorizedBranchIds: scope.authorizedBranchIds,
    });

    const format = String(searchParams.get("format") || "json").toLowerCase();
    if (format === "csv") {
      const section = String(searchParams.get("section") || "sales").toLowerCase();
      const csv = buildReportCsv(report, section);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="vaniga-valagam-${section}-report.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return apiSuccess({ report, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to generate reports.", 503);
  }
}
