import { apiError, getServerSession } from "@/lib/auth/session";
import { switchWorkspaceForSession } from "@/lib/auth/workspace";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated || !session.impersonation?.active) {
    return apiError(
      "FORBIDDEN",
      "No active Super Admin business inspection session found.",
      403
    );
  }

  try {
    const result = await switchWorkspaceForSession(
      session,
      { type: "SUPER_ADMIN" },
      request
    );
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return result.response;
  } catch (err) {
    console.error("POST /api/v1/admin/impersonation/exit failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to restore Super Admin session.", 500);
  }
}
