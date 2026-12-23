import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  cancelStoreReservation,
  convertReservationToPosSale,
  getPickupPermissionsForSession,
  releaseExpiredReservations,
  transitionStoreReservation,
  verifyReservationByCodeOrOtp,
} from "@/lib/pickup/service";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getPickupPermissionsForSession(session);
  if (!perms.canOperate) return apiError("FORBIDDEN", "Not authorized to manage reservations.", 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const action = String(body?.action || "").toUpperCase();
  const businessId = session.business.id;

  try {
    if (action === "APPROVE") {
      const res = await transitionStoreReservation(session, body.reservationId, "CONFIRMED");
      if (!res.ok) return apiError(res.code, res.message, res.status);
      return apiSuccess(res);
    }
    if (action === "MARK_READY") {
      const res = await transitionStoreReservation(session, body.reservationId, "READY_FOR_VISIT");
      if (!res.ok) return apiError(res.code, res.message, res.status);
      return apiSuccess(res);
    }
    if (action === "CANCEL") {
      const res = await cancelStoreReservation({
        businessId,
        reservationId: body.reservationId,
        reason: body.reason || "Cancelled by store",
        actorUserId: session.user.id,
        isCustomer: false,
      });
      if (!res.ok) return apiError(res.code, res.message, res.status);
      return apiSuccess(res);
    }
    if (action === "EXPIRE_SWEEP") {
      const res = await releaseExpiredReservations(businessId);
      return apiSuccess(res);
    }
    if (action === "VERIFY_OTP") {
      const res = await verifyReservationByCodeOrOtp(businessId, {
        codeOrQr: body.codeOrQr,
        otp: body.otp,
        session,
      });
      if (!res.ok) return apiError(res.code, res.message, res.status);
      return apiSuccess(res);
    }
    if (action === "CONVERT_TO_SALE") {
      const res = await convertReservationToPosSale(session, {
        reservationId: body.reservationId,
        otp: body.otp,
        items: body.items,
        paymentMethod: body.paymentMethod || "CASH",
        amountPaid: body.amountPaid ?? null,
        referenceNumber: body.referenceNumber || null,
      });
      if (!res.ok) return apiError(res.code || "CONVERSION_FAILED", res.message, res.status || 422);
      return apiSuccess(res);
    }
    return apiError("VALIDATION_ERROR", `Unsupported action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/pickup/actions failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process pickup reservation action.", 500);
  }
}
