import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  canAccessBusinessSupport,
  canManageBusinessSupport,
  createBusinessSupportTicket,
  listBusinessSupportTickets,
} from "@/lib/admin/support";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  if (!canAccessBusinessSupport(session)) {
    return apiError("FORBIDDEN", "You do not have permission to view support tickets.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const data = await listBusinessSupportTickets(session, {
      search: searchParams.get("search") || "",
      status: searchParams.get("status") || "ALL",
      category: searchParams.get("category") || "ALL",
      priority: searchParams.get("priority") || "ALL",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 10),
    });
    return apiSuccess({
      ...data,
      canManage: canManageBusinessSupport(session),
    });
  } catch (err) {
    console.error("GET /api/v1/support/tickets failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load support tickets.", 500);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  if (!canManageBusinessSupport(session)) {
    return apiError("FORBIDDEN", "You do not have permission to create support tickets.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await createBusinessSupportTicket(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result, 201);
  } catch (err) {
    console.error("POST /api/v1/support/tickets failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create support ticket.", 500);
  }
}
