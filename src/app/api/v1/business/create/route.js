import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/auth/rateLimit";
import {
  apiError,
  apiSuccess,
  getServerSession,
} from "@/lib/auth/session";
import { invalidateAuthContextCache } from "@/lib/auth/store";
import {
  canSessionCreateBusiness,
  createAdditionalBusinessForOwner,
  validateCreateBusinessPayload,
} from "@/lib/business/createBusiness";

export async function POST(request) {
  const session = await getServerSession();
  const authCheck = canSessionCreateBusiness(session);
  if (!authCheck.ok) {
    return apiError(authCheck.code, authCheck.message, authCheck.status);
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`business:create:${session.user.id}:${ip}`, {
    maxRequests: 5,
    windowMs: 10 * 60_000,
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

  const headerIdempotencyKey = request.headers.get("x-idempotency-key");
  const mergedBody =
    headerIdempotencyKey && !body?.idempotencyKey
      ? { ...body, idempotencyKey: headerIdempotencyKey }
      : body;

  const validation = validateCreateBusinessPayload(mergedBody);
  if (!validation.valid) {
    return apiError("VALIDATION_ERROR", validation.message, 422);
  }

  try {
    const result = await createAdditionalBusinessForOwner(
      session,
      validation.data
    );
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }

    const status = result.duplicate ? 200 : 201;
    // Newly created additional businesses start in PENDING approval status.
    // Keep the owner's active session on their currently approved business so
    // pending applications never receive operational dashboard access.
    invalidateAuthContextCache(session.user.authUid);
    return apiSuccess(
      {
        business: result.business,
        activeBranch: result.activeBranch,
        subscription: result.subscription,
        duplicate: Boolean(result.duplicate),
        approvalStatus: result.business?.status || "PENDING",
        switched: false,
        redirectTo: "/dashboard",
      },
      status
    );
  } catch (err) {
    console.error("POST /api/v1/business/create failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to create business.", 500);
  }
}
