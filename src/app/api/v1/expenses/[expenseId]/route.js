import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  canAccessExpenseForSession,
  getExpenseDetail,
  getExpensePermissionsForSession,
  updateExpenseRecord,
  validateExpenseRelations,
  validateExpenseUpdatePayload,
} from "@/lib/expense/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getExpensePermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view expenses.", 403);
  }

  const { expenseId } = await context.params;
  if (!isValidUuid(expenseId)) {
    return apiError("VALIDATION_ERROR", "Invalid expense ID format.", 422);
  }

  try {
    const detail = await getExpenseDetail(expenseId);
    if (!detail) {
      return apiError("NOT_FOUND", "Expense not found.", 404);
    }
    if (!canAccessExpenseForSession(session, detail.expense)) {
      return apiError("FORBIDDEN", "You do not have access to this expense.", 403);
    }
    return apiSuccess({ ...detail, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load expense details.", 503);
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getExpensePermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to update expenses.", 403);
  }

  const { expenseId } = await context.params;
  if (!isValidUuid(expenseId)) {
    return apiError("VALIDATION_ERROR", "Invalid expense ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const action = body?.action ? String(body.action).trim().toUpperCase() : null;
  if (action && !["APPROVE", "REJECT"].includes(action)) {
    return apiError("VALIDATION_ERROR", "Action must be APPROVE or REJECT.", 422);
  }
  if (action && !perms.canApprove) {
    return apiError("FORBIDDEN", "You do not have permission to approve or reject expenses.", 403);
  }

  try {
    const existingDetail = await getExpenseDetail(expenseId);
    if (!existingDetail) {
      return apiError("NOT_FOUND", "Expense not found.", 404);
    }
    const existing = existingDetail.expense;
    if (!canAccessExpenseForSession(session, existing)) {
      return apiError("FORBIDDEN", "You do not have access to modify this expense.", 403);
    }
    if (["APPROVED", "REJECTED"].includes(String(existing.status || "").toUpperCase())) {
      return apiError(
        "CONFLICT",
        `Expense is already ${String(existing.status).toLowerCase()} and cannot be modified.`,
        409
      );
    }

    const validation = validateExpenseUpdatePayload(body, existing);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 422);
    }

    if (!perms.isBusinessWide) {
      const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
      if (!allowed.has(validation.data.branchId)) {
        return apiError(
          "FORBIDDEN",
          "You can only assign expenses to your authorized branch.",
          403
        );
      }
    }

    const rel = await validateExpenseRelations(
      session.business.id,
      validation.data.branchId,
      validation.data.categoryId
    );
    if (!rel.ok) {
      return apiError("FORBIDDEN", rel.message, rel.status);
    }

    const detail = await updateExpenseRecord(
      session,
      existing,
      validation.data,
      action,
      body?.actionNotes ? String(body.actionNotes).slice(0, 255) : null
    );
    return apiSuccess({ ...detail, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update expense.", 503);
  }
}
