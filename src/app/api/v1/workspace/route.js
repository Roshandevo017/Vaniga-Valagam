import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getAvailableWorkspacesForSession } from "@/lib/auth/workspace";

export async function GET() {
  const session = await getServerSession();
  const result = await getAvailableWorkspacesForSession(session);
  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }
  return apiSuccess(result.data);
}
