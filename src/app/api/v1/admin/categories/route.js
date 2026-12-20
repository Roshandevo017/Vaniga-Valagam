import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  createBusinessCategory,
  listBusinessCategories,
} from "@/lib/admin/platformManagement";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listBusinessCategories({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/categories failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load business categories.", 500);
  }
}

export async function POST(request) {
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
    const result = await createBusinessCategory(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ categories: result.categories, counts: result.counts }, 201);
  } catch (err) {
    console.error("POST /api/v1/admin/categories failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create business category.", 500);
  }
}
