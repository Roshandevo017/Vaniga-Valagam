import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { dismissAnnouncementForBusinessSession } from "@/lib/admin/support";

export async function POST(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);

  try {
    const { announcementId } = await context.params;
    const result = await dismissAnnouncementForBusinessSession(session, announcementId);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ dismissed: true });
  } catch (err) {
    console.error("POST /api/v1/announcements/[announcementId]/dismiss failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to dismiss announcement.", 500);
  }
}
