import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getKhataPermissionsForSession,
  recordKhataAdjustment,
  recordKhataPayment,
  reverseKhataEntry,
  runKhataReminderScan,
} from "@/lib/khata/service";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getKhataPermissionsForSession(session);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const action = String(body?.action || "PAYMENT").toUpperCase();

  try {
    if (action === "PAYMENT" || action === "ADVANCE") {
      if (!perms.canRecordPayment) {
        return apiError("FORBIDDEN", "You do not have permission to record Khata payments.", 403);
      }
      const res = await recordKhataPayment(session, {
        ...body,
        isAdvance: action === "ADVANCE" || Boolean(body?.isAdvance),
      });
      if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }

    if (action === "ADJUSTMENT") {
      if (!perms.canReverseOrAdjust) {
        return apiError("FORBIDDEN", "Only Owner, Admin, or Branch Manager can post adjustments.", 403);
      }
      const res = await recordKhataAdjustment(session, body);
      if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }

    if (action === "REVERSE") {
      if (!perms.canReverseOrAdjust) {
        return apiError("FORBIDDEN", "Only Owner, Admin, or Branch Manager can reverse transactions.", 403);
      }
      const res = await reverseKhataEntry(session, body?.entryId, body?.reason);
      if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }

    if (action === "SEND_REMINDERS") {
      if (!perms.canManageLimits) {
        return apiError("FORBIDDEN", "Manager or Owner permission required to trigger reminders.", 403);
      }
      const res = await runKhataReminderScan(session);
      return apiSuccess(res);
    }

    return apiError("VALIDATION_ERROR", `Unsupported Khata action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/khata/transactions failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process Khata transaction.", 500);
  }
}
