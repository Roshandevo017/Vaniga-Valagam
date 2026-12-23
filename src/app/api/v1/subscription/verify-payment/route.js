import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getSubscriptionPermissions,
  verifyRazorpaySubscriptionPayment,
  verifySubscriptionPayment,
} from "@/lib/subscription/service";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getSubscriptionPermissions(session);
  if (!perms.canManage) {
    return apiError("FORBIDDEN", "Only the Business Owner can verify subscription payments.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const isRazorpayPayload =
      Boolean(body?.razorpay_order_id || body?.razorpay_payment_id || body?.razorpay_signature) ||
      String(body?.provider || "").toUpperCase().startsWith("RAZORPAY");

    const result = isRazorpayPayload
      ? await verifyRazorpaySubscriptionPayment(session, body)
      : await verifySubscriptionPayment(session, body);

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return apiSuccess({
      verified: Boolean(result.verified),
      alreadyVerified: Boolean(result.alreadyVerified),
      status: result.status || (result.verified ? "VERIFIED" : "FAILED"),
      provider: result.provider || null,
      isTestMode: Boolean(result.isTestMode),
      invoiceNumber: result.invoiceNumber || null,
      providerPaymentId: result.providerPaymentId || null,
      overview: result.overview,
    });
  } catch (err) {
    console.error("POST /api/v1/subscription/verify-payment failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to verify payment.", 500);
  }
}
