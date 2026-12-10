import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  assertSuperAdminSession,
  deletePlatformRole,
  listPlatformRoles,
  upsertPlatformRolePermissions,
} from "@/lib/admin/service";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    return apiSuccess(await listPlatformRoles());
  } catch (err) {
    console.error("GET /api/v1/admin/roles failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load roles and permissions.", 500);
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
    const result = await upsertPlatformRolePermissions(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result);
  } catch (err) {
    console.error("POST /api/v1/admin/roles failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to save role permissions.", 500);
  }
}

export async function PATCH(request) {
  return POST(request);
}

export async function DELETE(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const roleCode = searchParams.get("roleCode") || "";
    const result = await deletePlatformRole(session, roleCode);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(result);
  } catch (err) {
    console.error("DELETE /api/v1/admin/roles failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to delete role.", 500);
  }
}
