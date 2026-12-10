import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createExpenseCategory,
  findExpenseCategoryByName,
  getExpensePermissionsForSession,
  listExpenseCategoriesForBusiness,
  validateExpenseCategoryPayload,
} from "@/lib/expense/service";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getExpensePermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view expense categories.", 403);
  }

  try {
    const categories = await listExpenseCategoriesForBusiness(session.business.id);
    return apiSuccess({ categories, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load expense categories.", 503);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getExpensePermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to create expense categories.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateExpenseCategoryPayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  try {
    const existing = await findExpenseCategoryByName(
      session.business.id,
      validation.data.name
    );
    if (existing) {
      return apiError(
        "CONFLICT",
        `Expense category "${validation.data.name}" already exists.`,
        409
      );
    }
    const category = await createExpenseCategory(session.business.id, validation.data);
    return apiSuccess({ category, permissions: perms }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to create expense category.", 503);
  }
}
