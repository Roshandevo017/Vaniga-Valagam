import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { createAdminAnnouncement, listAdminAnnouncements } from "@/lib/admin/support";

export async function GET(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { searchParams } = new URL(request.url);
    const result = await listAdminAnnouncements({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "ALL",
      type: searchParams.get("type") || "ALL",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 15),
    });
    return apiSuccess(result);
  } catch (err) {
    console.error("GET /api/v1/admin/announcements failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load announcements.", 500);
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
    const result = await createAdminAnnouncement(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(await listAdminAnnouncements(), 201);
  } catch (err) {
    console.error("POST /api/v1/admin/announcements failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create announcement.", 500);
  }
}
