import { apiError, apiSuccess, getCustomerServerSession } from "@/lib/auth/session";

export async function GET() {
  const session = await getCustomerServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHENTICATED", "No active customer session.", 401, {
      reason: session.reason,
    });
  }

  return apiSuccess({
    authenticated: true,
    isCustomer: true,
    expiresAt: session.expiresAt,
    redirectTo: session.redirectTo,
    user: session.user,
  });
}
