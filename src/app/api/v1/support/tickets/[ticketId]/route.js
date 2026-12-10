import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  canAccessBusinessSupport,
  canManageBusinessSupport,
  getBusinessSupportTicketDetail,
  replyToSupportTicketAsBusiness,
  updateBusinessSupportTicketStatus,
} from "@/lib/admin/support";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  if (!canAccessBusinessSupport(session)) {
    return apiError("FORBIDDEN", "You do not have permission to view support tickets.", 403);
  }

  try {
    const { ticketId } = await context.params;
    const detail = await getBusinessSupportTicketDetail(session, ticketId);
    if (!detail) return apiError("NOT_FOUND", "Support ticket not found.", 404);
    return apiSuccess({ ...detail, canManage: canManageBusinessSupport(session) });
  } catch (err) {
    console.error("GET /api/v1/support/tickets/[ticketId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load support ticket.", 500);
  }
}

export async function POST(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  if (!canManageBusinessSupport(session)) {
    return apiError("FORBIDDEN", "You do not have permission to reply to support tickets.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { ticketId } = await context.params;
    const result = await replyToSupportTicketAsBusiness(session, ticketId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result.detail, 201);
  } catch (err) {
    console.error("POST /api/v1/support/tickets/[ticketId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to send reply.", 500);
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  if (!canManageBusinessSupport(session)) {
    return apiError("FORBIDDEN", "You do not have permission to update support tickets.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { ticketId } = await context.params;
    const result = await updateBusinessSupportTicketStatus(session, ticketId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result.detail);
  } catch (err) {
    console.error("PATCH /api/v1/support/tickets/[ticketId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update support ticket status.", 500);
  }
}
