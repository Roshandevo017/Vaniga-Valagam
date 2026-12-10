import { hasPermission } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  listComplianceRecords,
  queueComplianceSubmission,
} from "@/lib/gst/gst-compliance-service";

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
    const records = await listComplianceRecords(
      session.business.id,
      searchParams.get("recordType") || null
    );
    return apiSuccess({ records });
  } catch (err) {
    console.error("GET /api/v1/gst/compliance failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load GST compliance records.", 503);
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
    return apiError("FORBIDDEN", "You do not have permission to prepare GST filings.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const res = await queueComplianceSubmission(session.business.id, body);
    if (!res.ok) {
      return apiError("VALIDATION_ERROR", res.message, res.status || 422);
    }
    return apiSuccess(res, 201);
  } catch (err) {
    console.error("POST /api/v1/gst/compliance failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to prepare GST compliance submission.", 503);
  }
}
