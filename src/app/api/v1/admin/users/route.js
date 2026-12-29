import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  assertSuperAdminSession,
  createPlatformUser,
  listPlatformUsers,
} from "@/lib/admin/service";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listPlatformUsers({
      search: searchParams.get("q") || "",
      businessId: searchParams.get("businessId") || "ALL",
      businessStatus: searchParams.get("businessStatus") || "ALL",
      roleCode: searchParams.get("roleCode") || "ALL",
      status: searchParams.get("status") || "ALL",
      accountType: searchParams.get("accountType") || "ALL",
      fromDate: searchParams.get("fromDate") || "",
      toDate: searchParams.get("toDate") || "",
      sortBy: searchParams.get("sortBy") || "createdAt_desc",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/users failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load platform users.", 500);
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
    const result = await createPlatformUser(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ userId: result.userId }, 201);
  } catch (err) {
    console.error("POST /api/v1/admin/users failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create user.", 500);
  }
}
