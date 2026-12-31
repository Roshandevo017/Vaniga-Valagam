import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  refreshAndVerifyPaymentIntent,
  updatePaymentIntentAction,
} from "@/lib/payments/merchant/intentService";
import { getPosPermissionsForSession } from "@/lib/pos/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to check payment status.", 403);
  }

  const { intentId } = await context.params;
  try {
    const result = await refreshAndVerifyPaymentIntent(session, intentId);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ intent: result.intent });
  } catch (err) {
    console.error("GET /api/v1/pos/payments/intents/[intentId] failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to check payment status.", 503);
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to update payment intents.", 403);
  }

  const { intentId } = await context.params;
  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await updatePaymentIntentAction(session, intentId, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ intent: result.intent, deduplicated: Boolean(result.deduplicated) });
  } catch (err) {
    console.error("PATCH /api/v1/pos/payments/intents/[intentId] failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to update payment intent.", 503);
  }
}
