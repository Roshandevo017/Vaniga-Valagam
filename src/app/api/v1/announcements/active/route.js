import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getActiveAnnouncementsForBusinessSession } from "@/lib/admin/support";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiSuccess({ announcements: [] });

  try {
    const announcements = await getActiveAnnouncementsForBusinessSession(session);
    return apiSuccess({ announcements });
  } catch (err) {
    console.error("GET /api/v1/announcements/active failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load announcements.", 500);
  }
}
