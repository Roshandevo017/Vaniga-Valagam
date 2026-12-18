import {
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  normalizePhone,
} from "@/lib/auth/config";
import { apiError, apiSuccess } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { findUserProfileByPhone } from "@/lib/auth/store";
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

  const rawIdentifier = String(body?.identifier || body?.email || "").trim();
  const isEmail = isValidEmail(normalizeEmail(rawIdentifier));
  const isPhone = isValidPhone(normalizePhone(rawIdentifier));

  if (!rawIdentifier || (!isEmail && !isPhone)) {
    return apiError(
      "VALIDATION_ERROR",
      "Please enter a valid registered email address or phone number.",
      422
    );
  }

  let targetEmail = isEmail ? normalizeEmail(rawIdentifier) : null;
  if (!targetEmail && isPhone) {
    const profile = await findUserProfileByPhone(rawIdentifier);
    targetEmail = profile?.email ? normalizeEmail(profile.email) : null;
  }

  if (targetEmail) {
    // Delegate password reset email/OOB generation to Firebase Authentication.
    await sendFirebasePasswordReset(targetEmail).catch(() => null);
  }

  // Always return a generic non-enumerating response.
  return apiSuccess({
    message:
      "If an active account matches that email or phone number, password reset instructions have been sent.",
  });
}
