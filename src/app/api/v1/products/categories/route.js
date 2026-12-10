import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  createCategoryForBusiness,
  findCategoryByName,
  getProductPermissionsForSession,
  listCategoriesForBusiness,
  validateCategoryPayload,
} from "@/lib/product/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getProductPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view categories.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const categories = await listCategoriesForBusiness(session.business.id, {
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "all",
    });
    return apiSuccess({ categories, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load categories.", 503);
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

  const perms = getProductPermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to manage categories.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateCategoryPayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  try {
    const existing = await findCategoryByName(session.business.id, validation.data.name);
    if (existing) {
      return apiError(
        "CONFLICT",
        `Category "${validation.data.name}" already exists.`,
        409
      );
    }

    const created = await createCategoryForBusiness(session.business.id, validation.data);
    return apiSuccess({ category: created, permissions: perms }, 201);
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to create category.", 503);
  }
}
