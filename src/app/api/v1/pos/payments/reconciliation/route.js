import { NextResponse } from "next/server";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession, resolveEffectiveBranchScope } from "@/lib/auth/session";
import {
  buildPaymentReconciliationCsv,
  buildPaymentReconciliationReport,
} from "@/lib/payments/merchant/reconciliationService";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }

  const role = session.user?.role;
  const perms = session.user?.permissions || [];
  const canRead =
    role === USER_ROLES.BUSINESS_OWNER ||
    role === USER_ROLES.BUSINESS_ADMIN ||
    role === USER_ROLES.BRANCH_MANAGER ||
    hasPermission(perms, "reports:read") ||
    hasPermission(perms, "pos:refund");

  if (!canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view payment reconciliation reports.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const scope = resolveEffectiveBranchScope(session, searchParams.get("branchId"));
    if (!scope.ok) {
      return apiError(scope.code, scope.message, scope.status);
    }

    const report = await buildPaymentReconciliationReport(session.business.id, {
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      branchId: scope.branchId || "all",
      method: String(searchParams.get("method") || "ALL").toUpperCase(),
      restrictToAuthorized: scope.restrictToAuthorized,
      authorizedBranchIds: scope.authorizedBranchIds,
    });

    if (String(searchParams.get("format") || "json").toLowerCase() === "csv") {
      const csv = buildPaymentReconciliationCsv(report);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="vaniga-valagam-payment-reconciliation.csv"',
          "Cache-Control": "no-store",
        },
      });
    }

    return apiSuccess({ report });
  } catch (err) {
    console.error("GET /api/v1/pos/payments/reconciliation failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to generate payment reconciliation report.", 503);
  }
}
