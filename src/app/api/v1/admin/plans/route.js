import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  assertSuperAdminSession,
  createPlatformPlan,
  listPlatformPlans,
} from "@/lib/admin/service";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const plans = await listPlatformPlans();
    return apiSuccess({ plans });
  } catch (err) {
    console.error("GET /api/v1/admin/plans failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load subscription plans.", 500);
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
    const result = await createPlatformPlan(session, body);
    if (!result.ok) return apiError(result.code, result.message, result.status);
    return apiSuccess({ plans: result.plans }, 201);
  } catch (err) {
    console.error("POST /api/v1/admin/plans failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create plan.", 500);
  }
}
