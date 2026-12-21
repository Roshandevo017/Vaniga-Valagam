import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  applyLeave,
  approveCashDrawer,
  closeCashDrawer,
  decideLeave,
  generatePayroll,
  getHrDashboardOverview,
  getHrPermissions,
  openCashDrawer,
  recordAttendance,
  saveSalaryStructure,
  saveShift,
} from "@/lib/hr/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  try {
    return apiSuccess(await getHrDashboardOverview(session));
  } catch (err) {
    console.error("GET /api/v1/hr failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load HR dashboard.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getHrPermissions(session);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Invalid JSON.", 400);
  }

  const action = String(body?.action || "").toUpperCase();
  try {
    if (action === "CHECK_IN" || action === "CHECK_OUT") {
      return apiSuccess(await recordAttendance(session, { type: action, branchId: body.branchId, note: body.note }), 201);
    }
    if (action === "SAVE_SHIFT") {
      if (!perms.isManager) return apiError("FORBIDDEN", "Manager or Admin required.", 403);
      const res = await saveShift(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "APPLY_LEAVE") {
      const res = await applyLeave(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    if (action === "DECIDE_LEAVE") {
      if (!perms.canApproveLeaves) return apiError("FORBIDDEN", "Manager or Admin required.", 403);
      const res = await decideLeave(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "SAVE_SALARY") {
      if (!perms.canViewSalaries) return apiError("FORBIDDEN", "Owner or Admin required to edit salaries.", 403);
      const res = await saveSalaryStructure(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "RUN_PAYROLL") {
      if (!perms.canRunPayroll) return apiError("FORBIDDEN", "Owner or Admin required to run payroll.", 403);
      const res = await generatePayroll(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    if (action === "OPEN_DRAWER") {
      return apiSuccess(await openCashDrawer(session, body), 201);
    }
    if (action === "CLOSE_DRAWER") {
      const res = await closeCashDrawer(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "APPROVE_DRAWER") {
      if (!perms.canApproveCashDrawer) return apiError("FORBIDDEN", "Manager required.", 403);
      return apiSuccess(await approveCashDrawer(session, body.drawerId));
    }
    return apiError("VALIDATION_ERROR", `Unsupported HR action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/hr failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process HR action.", 500);
  }
}
