import { isValidEmail, normalizeEmail } from "@/lib/auth/config";
import { apiError, apiSuccess } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { sendFirebasePasswordReset } from "@/lib/firebase/authRest";

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth:forgot:${ip}`, { maxRequests: 5, windowMs: 15 * 60_000 });
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const rawEmail = String(body?.email || body?.identifier || "").trim();
  const targetEmail = normalizeEmail(rawEmail);

  if (!rawEmail || !isValidEmail(targetEmail)) {
    return apiError(
      "VALIDATION_ERROR",
      "Please enter a valid registered email address. Phone OTP password reset is not enabled.",
      422
    );
  }

  const acctRl = checkRateLimit(`auth:forgot:acct:${targetEmail}`, {
    maxRequests: 5,
    windowMs: 15 * 60_000,
  });
  if (!acctRl.allowed) return rateLimitExceededResponse(acctRl.retryAfterSeconds);

  // Delegate password reset email/OOB generation to Firebase Authentication.
  await sendFirebasePasswordReset(targetEmail).catch(() => null);

  // Always return a generic non-enumerating response.
  return apiSuccess({
    message:
      "If an active account matches that email address, password reset instructions have been sent.",
  });
}
