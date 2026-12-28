import {
  attachSessionCookie,
  apiError,
  apiSuccess,
  buildSessionPayload,
  isHttpsRequest,
} from "@/lib/auth/session";
import { signSessionToken } from "@/lib/auth/crypto";
import { registerActiveSession } from "@/lib/auth/store";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { getDefaultRouteForRole } from "@/lib/auth/rbac";
import {
  registerBusinessAndOwner,
  validateRegistrationPayload,
} from "@/lib/auth/register";

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth:register:${ip}`, { maxRequests: 5, windowMs: 15 * 60_000 });
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const validation = validateRegistrationPayload(body);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  const result = await registerBusinessAndOwner(validation.data);
  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }

  if (result.requiresEmailVerification) {
    return apiSuccess(
      {
        requiresEmailVerification: true,
        redirectTo: "/login",
        user: result.user,
        business: result.business,
        activeBranch: result.activeBranch,
        subscription: result.subscription,
        verificationEmailQueued: result.verificationEmailQueued,
      },
      201
    );
  }

  const { context, branchId, subscription, verificationEmailQueued } = result;
  const payload = buildSessionPayload(context, branchId);
  const token = signSessionToken(payload);

  await registerActiveSession({
    jti: payload.jti,
    userId: context.user.id,
    businessId: context.business?.id || null,
    businessName: context.business?.name || null,
    roleCode: context.user.role,
  });

  const response = apiSuccess(
    {
      redirectTo: getDefaultRouteForRole(context.user.role),
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      user: context.user,
      business: context.business,
      activeBranch: context.authorizedBranches[0] || null,
      authorizedBranches: context.authorizedBranches,
      subscription,
      verificationEmailQueued,
    },
    201
  );

  return attachSessionCookie(response, token, isHttpsRequest(request));
}
