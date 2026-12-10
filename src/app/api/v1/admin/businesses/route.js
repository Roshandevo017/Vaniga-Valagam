import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  assertSuperAdminSession,
  createPlatformBusiness,
  listPlatformBusinesses,
} from "@/lib/admin/service";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listPlatformBusinesses({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      planCode: searchParams.get("planCode") || "ALL",
      city: searchParams.get("city") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/businesses failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load businesses.", 500);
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
    const result = await createPlatformBusiness(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result.detail, 201);
  } catch (err) {
    console.error("POST /api/v1/admin/businesses failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create business.", 500);
  }
}
