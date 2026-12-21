import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  getPartnerDashboard,
  registerPartnerAccount,
  requestPartnerPayout,
  updatePartnerBankDetails,
} from "@/lib/partner/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Sign in to access the Partner Portal.", 401);
  try {
    return apiSuccess(await getPartnerDashboard(session.user.id));
  } catch (err) {
    console.error("GET /api/v1/partner failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load partner dashboard.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Sign in required.", 401);
  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }

  const action = String(body?.action || "REGISTER").toUpperCase();
  try {
    if (action === "REGISTER") {
      const res = await registerPartnerAccount(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    if (action === "UPDATE_BANK") {
      const res = await updatePartnerBankDetails(session, body);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "REQUEST_PAYOUT") {
      const res = await requestPartnerPayout(session, body.amount);
      if (!res.ok) return apiError("VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    return apiError("VALIDATION_ERROR", `Unsupported action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/partner failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process partner action.", 500);
  }
}
