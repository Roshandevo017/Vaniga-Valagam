import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  getAdminSupportTicketDetail,
  replyToSupportTicketAsAdmin,
  updateAdminSupportTicket,
} from "@/lib/admin/support";

export async function GET(_request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { ticketId } = await context.params;
    const detail = await getAdminSupportTicketDetail(ticketId);
    if (!detail) return apiError("NOT_FOUND", "Support ticket not found.", 404);
    return apiSuccess(detail);
  } catch (err) {
    console.error("GET /api/v1/admin/support/tickets/[ticketId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load support ticket details.", 500);
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { ticketId } = await context.params;
    const result = await updateAdminSupportTicket(session, ticketId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result.detail);
  } catch (err) {
    console.error("PATCH /api/v1/admin/support/tickets/[ticketId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update support ticket.", 500);
  }
}

export async function POST(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const { ticketId } = await context.params;
    const result = await replyToSupportTicketAsAdmin(session, ticketId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result.detail, 201);
  } catch (err) {
    console.error("POST /api/v1/admin/support/tickets/[ticketId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to send reply.", 500);
  }
}
