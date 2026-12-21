import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import {
  COMMISSION_TARGET_TYPE,
  decideCommissionOrPayout,
  getSuperAdminPartnersOverview,
  PAYOUT_TARGET_TYPE,
  syncCommissionsFromPayments,
  updatePartnerPolicy,
  updatePartnerStatus,
} from "@/lib/partner/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (session.user?.role !== USER_ROLES.SUPER_ADMIN) return apiError("FORBIDDEN", "Super Admin access required.", 403);
  try {
    return apiSuccess(await getSuperAdminPartnersOverview());
  } catch (err) {
    console.error("GET /api/v1/admin/partners failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load partner management.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (session.user?.role !== USER_ROLES.SUPER_ADMIN) return apiError("FORBIDDEN", "Super Admin access required.", 403);
  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }

  const action = String(body?.action || "").toUpperCase();
  try {
    if (action === "UPDATE_POLICY") return apiSuccess(await updatePartnerPolicy(session, body));
    if (action === "SET_PARTNER_STATUS") {
      const res = await updatePartnerStatus(session, body.partnerId, body.status);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "SYNC_COMMISSIONS") return apiSuccess(await syncCommissionsFromPayments(session));
    if (action === "DECIDE_COMMISSION") {
      const res = await decideCommissionOrPayout(session, { id: body.id, targetType: COMMISSION_TARGET_TYPE, status: body.status });
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "DECIDE_PAYOUT") {
      const res = await decideCommissionOrPayout(session, { id: body.id, targetType: PAYOUT_TARGET_TYPE, status: body.status, paymentReference: body.paymentReference });
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    return apiError("VALIDATION_ERROR", `Unsupported action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/admin/partners failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to execute partner admin action.", 500);
  }
}
