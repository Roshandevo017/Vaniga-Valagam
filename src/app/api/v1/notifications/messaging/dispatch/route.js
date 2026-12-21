import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import {
  dispatchNotificationEvent,
  processRetryQueue,
  sendCreditPaymentReminder,
  sendDailySalesSummary,
  sendReservationExpiryReminders,
} from "@/lib/messaging/engine";

function canDispatch(session) {
  return [
    USER_ROLES.BUSINESS_OWNER,
    USER_ROLES.BUSINESS_ADMIN,
    USER_ROLES.BRANCH_MANAGER,
  ].includes(session.user?.role);
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  if (!canDispatch(session)) {
    return apiError("FORBIDDEN", "You are not authorized to dispatch notifications.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const businessId = session.business.id;
  const action = String(body?.action || "EVENT").toUpperCase();

  try {
    if (action === "DAILY_SALES_SUMMARY") {
      const res = await sendDailySalesSummary(businessId, {
        branchId: body.branchId || null,
        dateKey: body.dateKey || null,
        actorUserId: session.user.id,
      });
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message || "Unable to send daily summary.", res.status || 422);
      return apiSuccess(res);
    }

    if (action === "CREDIT_PAYMENT_REMINDER") {
      const res = await sendCreditPaymentReminder(session, {
        customerId: body.customerId,
        dueAmount: body.dueAmount,
        dueDate: body.dueDate,
        note: body.note,
      });
      if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message || "Unable to send credit reminder.", res.status || 422);
      return apiSuccess(res);
    }

    if (action === "RESERVATION_EXPIRY_REMINDERS") {
      const res = await sendReservationExpiryReminders(businessId, {
        actorUserId: session.user.id,
      });
      return apiSuccess(res);
    }

    if (action === "PROCESS_RETRY_QUEUE") {
      const res = await processRetryQueue({ businessId, limit: Number(body.limit) || 20 });
      return apiSuccess(res);
    }

    // Generic event or invoice share dispatch
    const eventKey = String(body?.eventKey || "ORDER_CONFIRMATION").toUpperCase();
    const res = await dispatchNotificationEvent({
      businessId,
      branchId: body.branchId || null,
      businessName: session.business?.name || null,
      eventKey,
      channels: Array.isArray(body.channels) ? body.channels : null,
      recipientPhone: body.recipientPhone,
      recipientName: body.recipientName || "",
      customerId: body.customerId || null,
      variables: body.variables && typeof body.variables === "object" ? body.variables : {},
      documentUrl: body.documentUrl || null,
      documentFilename: body.documentFilename || null,
      referenceType: body.referenceType || "MANUAL_DISPATCH",
      referenceId: body.referenceId || null,
      idempotencyKey: body.idempotencyKey || null,
      actorUserId: session.user.id,
      forceResend: Boolean(body.forceResend),
    });

    return apiSuccess(res);
  } catch (err) {
    console.error("POST /api/v1/notifications/messaging/dispatch failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process notification dispatch.", 500);
  }
}
