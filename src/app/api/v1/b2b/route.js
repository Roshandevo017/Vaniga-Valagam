import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  checkB2bEntitlement,
  createQuotationOrOrder,
  getB2bOverview,
  getB2bPermissions,
  ORDER_TARGET_TYPE,
  QUOTATION_TARGET_TYPE,
  saveWholesalePricingRule,
  updateB2bDocumentStatus,
  upsertDealerAccount,
} from "@/lib/b2b/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getB2bPermissions(session);
  if (!perms.canView) return apiError("FORBIDDEN", "Not authorized to access B2B Wholesale.", 403);

  try {
    return apiSuccess({ ...(await getB2bOverview(session.business.id)), permissions: perms });
  } catch (err) {
    console.error("GET /api/v1/b2b failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load B2B wholesale dashboard.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getB2bPermissions(session);
  if (!perms.isManager) return apiError("FORBIDDEN", "Manager or Admin required.", 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Invalid JSON.", 400);
  }

  const action = String(body?.action || "").toUpperCase();
  const businessId = session.business.id;
  const errCode = (res) => (res?.status === 404 ? "NOT_FOUND" : res?.status === 409 ? "CONFLICT" : "VALIDATION_ERROR");
  try {
    const entitlement = await checkB2bEntitlement(businessId);
    if (!entitlement.allowed) {
      return apiError("FORBIDDEN", "B2B Wholesale is unavailable on this plan.", 403);
    }
    if (action === "UPSERT_DEALER") {
      const res = await upsertDealerAccount({
        businessId,
        customerId: body.customerId,
        body,
        actorUserId: session.user.id,
        isAdmin: true,
      });
      if (!res.ok) return apiError(errCode(res), res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "SAVE_RULE") {
      const res = await saveWholesalePricingRule(session, body);
      if (!res.ok) return apiError(errCode(res), res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "CREATE_QUOTATION" || action === "CREATE_ORDER") {
      const res = await createQuotationOrOrder({
        businessId,
        dealer: body.dealer || { customerId: body.customerId, companyName: body.companyName, gstin: body.gstin },
        branchId: body.branchId,
        items: body.items,
        kind: action === "CREATE_ORDER" ? "ORDER" : "QUOTATION",
        note: body.note || "",
        actorUserId: session.user.id,
      });
      if (!res.ok) return apiError(errCode(res), res.message, res.status || 422);
      return apiSuccess(res, 201);
    }
    if (action === "UPDATE_QUOTATION_STATUS") {
      const res = await updateB2bDocumentStatus(session, { id: body.id, targetType: QUOTATION_TARGET_TYPE, status: body.status });
      if (!res.ok) return apiError(errCode(res), res.message, res.status || 422);
      return apiSuccess(res);
    }
    if (action === "UPDATE_ORDER_STATUS") {
      const res = await updateB2bDocumentStatus(session, { id: body.id, targetType: ORDER_TARGET_TYPE, status: body.status });
      if (!res.ok) return apiError(errCode(res), res.message, res.status || 422);
      return apiSuccess(res);
    }
    return apiError("VALIDATION_ERROR", `Unsupported B2B action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/b2b failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process B2B action.", 500);
  }
}
