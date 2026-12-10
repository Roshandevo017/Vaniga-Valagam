import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import {
  deleteAdminAnnouncement,
  listAdminAnnouncements,
  updateAdminAnnouncement,
} from "@/lib/admin/support";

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
    const { announcementId } = await context.params;
    const result = await updateAdminAnnouncement(session, announcementId, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(await listAdminAnnouncements());
  } catch (err) {
    console.error("PATCH /api/v1/admin/announcements/[announcementId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update announcement.", 500);
  }
}

export async function DELETE(_request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { announcementId } = await context.params;
    const result = await deleteAdminAnnouncement(session, announcementId);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess(await listAdminAnnouncements());
  } catch (err) {
    console.error("DELETE /api/v1/admin/announcements/[announcementId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to delete announcement.", 500);
  }
}
