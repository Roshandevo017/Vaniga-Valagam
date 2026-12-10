import { apiError, clearSessionCookie, getServerSession, apiSuccess } from "@/lib/auth/session";

export async function GET() {
  const session = await getServerSession();

  if (!session.authenticated) {
    const code = session.reason === "expired" ? "SESSION_EXPIRED" : "UNAUTHORIZED";
    const message =
      session.reason === "expired"
        ? "Your session has expired. Please sign in again."
        : "Authentication required.";
    const response = apiError(code, message, 401);
    return clearSessionCookie(response);
  }

  return apiSuccess({
    expiresAt: session.expiresAt,
    redirectTo: session.redirectTo,
    user: session.user,
    business: session.business,
    activeBranch: session.activeBranch,
    branchScope: session.branchScope || (session.activeBranch ? "SINGLE" : "NONE"),
    authorizedBranches: session.authorizedBranches,
    authorizedBusinesses: session.authorizedBusinesses || [],
    hasSuperAdminAccess: Boolean(session.hasSuperAdminAccess),
    impersonation: session.impersonation || null,
  });
}
