import { hasPermission } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createGstRateMaster,
  createHsnSacMaster,
  listHsnSacAndRates,
} from "@/lib/gst/gst-compliance-service";

export async function GET() {
  const session = await getServerSession();
  if (!session?.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  if (!hasPermission(session.user?.permissions || [], "reports:read")) {
    return apiError("FORBIDDEN", "Permission denied.", 403);
  }

  try {
    const data = await listHsnSacAndRates(session.business.id);
    return apiSuccess(data);
  } catch (err) {
    console.error("GET /api/v1/gst/hsn-rates failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load HSN/SAC and tax rates.", 503);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session?.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  if (!hasPermission(session.user?.permissions || [], "business:write")) {
    return apiError("FORBIDDEN", "Only authorized business admins can manage GST masters.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const kind = String(body?.kind || "HSN_SAC").toUpperCase();
    const res =
      kind === "RATE_SLAB"
        ? await createGstRateMaster(session.business.id, body)
        : await createHsnSacMaster(session.business.id, body);
    if (!res.ok) {
      return apiError("VALIDATION_ERROR", res.message, res.status || 422);
    }
    return apiSuccess({ id: res.id }, 201);
  } catch (err) {
    console.error("POST /api/v1/gst/hsn-rates failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to save HSN/SAC or rate slab.", 503);
  }
}
