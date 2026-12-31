import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createPosPaymentIntent,
  listPaymentIntentsForSale,
} from "@/lib/payments/merchant/intentService";
import { getPosPermissionsForSession } from "@/lib/pos/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to view POS payment intents.", 403);
  }

  const { searchParams } = new URL(request.url);
  const saleOrderId = searchParams.get("saleOrderId") || "";
  if (!saleOrderId) {
    return apiError("VALIDATION_ERROR", "saleOrderId query parameter is required.", 422);
  }

  try {
    const intents = await listPaymentIntentsForSale(saleOrderId, session.business.id);
    return apiSuccess({ intents });
  } catch (err) {
    console.error("GET /api/v1/pos/payments/intents failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load payment intents.", 503);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to initiate POS payments.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await createPosPaymentIntent(session, body);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({ intent: result.intent, deduplicated: Boolean(result.deduplicated) }, result.deduplicated ? 200 : 201);
  } catch (err) {
    console.error("POST /api/v1/pos/payments/intents failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to initiate payment request.", 503);
  }
}
