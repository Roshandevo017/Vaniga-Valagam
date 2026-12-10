import { hasPermission } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { listItcEntries, updateItcEntryStatus } from "@/lib/gst/gst-compliance-service";

export async function GET(request) {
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
    const { searchParams } = new URL(request.url);
    const entries = await listItcEntries(session.business.id, {
      branchId: searchParams.get("branchId") || "all",
      eligibilityStatus: searchParams.get("eligibilityStatus") || "ALL",
      itcPeriod: searchParams.get("itcPeriod") || "",
    });
    return apiSuccess({ entries });
  } catch (err) {
    console.error("GET /api/v1/gst/itc failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load ITC ledger.", 503);
  }
}

export async function PATCH(request) {
  const session = await getServerSession();
  if (!session?.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }
  if (!hasPermission(session.user?.permissions || [], "business:write")) {
    return apiError("FORBIDDEN", "You do not have permission to modify ITC entries.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  if (!body?.id) {
    return apiError("VALIDATION_ERROR", "ITC entry id is required.", 422);
  }

  try {
    const res = await updateItcEntryStatus(session.business.id, String(body.id), body);
    if (!res.ok) {
      return apiError("NOT_FOUND", res.message, res.status || 404);
    }
    return apiSuccess({ updated: true });
  } catch (err) {
    console.error("PATCH /api/v1/gst/itc failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to update ITC entry.", 503);
  }
}
