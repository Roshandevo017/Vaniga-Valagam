import { apiError, getServerSession } from "@/lib/auth/session";
import { switchWorkspaceForSession } from "@/lib/auth/workspace";
import { assertSuperAdminSession } from "@/lib/admin/service";

export async function POST(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body = {};
  try {
    body = await request.json();
  } catch {
    // optional reason
  }

  try {
    const { businessId } = await context.params;
    const result = await switchWorkspaceForSession(
      session,
      {
        type: "BUSINESS",
        businessId,
        reason: body?.reason || null,
      },
      request
    );
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return result.response;
  } catch (err) {
    console.error("POST /api/v1/admin/businesses/[businessId]/impersonate failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to start business inspection session.", 500);
  }
}
