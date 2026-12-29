import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/auth/rateLimit";
import { apiError, getServerSession } from "@/lib/auth/session";
import { switchWorkspaceForSession } from "@/lib/auth/workspace";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`workspace:switch:${session.user.id}:${ip}`, {
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const result = await switchWorkspaceForSession(session, body, request);
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }
    return result.response;
  } catch (err) {
    console.error("POST /api/v1/workspace/switch failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to switch workspace.", 500);
  }
}
