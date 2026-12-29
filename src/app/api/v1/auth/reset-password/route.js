import { apiError, apiSuccess } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { findUserProfileByEmail, revokeAllUserSessions } from "@/lib/auth/store";
import { getEmailConfig } from "@/lib/email/config";
import { sendTransactionalEmail } from "@/lib/email/service";
import { getAdminAuth } from "@/lib/firebase/admin";
import { confirmFirebasePasswordReset } from "@/lib/firebase/authRest";

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth:reset:${ip}`, { maxRequests: 5, windowMs: 15 * 60_000 });
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const oobCode = String(body?.token || body?.oobCode || "").trim();
  const newPassword = String(body?.newPassword || "");

  if (!oobCode) {
    return apiError("VALIDATION_ERROR", "Reset code is required.", 422);
  }

  const hasMinLen = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasNumber = /\d/.test(newPassword);

  if (!hasMinLen || !hasLetter || !hasNumber) {
    return apiError(
      "VALIDATION_ERROR",
      "Password must be at least 8 characters and include both letters and numbers.",
      422
    );
  }

  const result = await confirmFirebasePasswordReset(oobCode, newPassword);
  if (!result.ok) {
    return apiError(
      "INVALID_RESET_TOKEN",
      "This password reset link is invalid or has expired.",
      400
    );
  }

  const resetEmail = result.data?.email ? String(result.data.email).trim().toLowerCase() : "";
  if (resetEmail) {
    const profile = await findUserProfileByEmail(resetEmail).catch(() => null);
    if (profile?.id) {
      if (profile.authUid) {
        await getAdminAuth().revokeRefreshTokens(profile.authUid).catch(() => null);
      }
      await revokeAllUserSessions(profile.id, {
        authUid: profile.authUid || null,
      });

      // Dispatch a non-blocking security notice when transactional email is configured.
      if (getEmailConfig().configured) {
        sendTransactionalEmail({
          toEmail: resetEmail,
          toName: profile.fullName || "Owner",
          template: "password_reset_success",
          variables: {
            ownerName: profile.fullName || "Owner",
            resetAt: new Date().toISOString(),
          },
          dedupeKey: `pwreset:${profile.id}:${Math.floor(Date.now() / 60_000)}`,
          actorUserId: profile.id,
        }).catch(() => null);
      }
    }
  }

  return apiSuccess({
    message:
      "Your password has been updated and active sessions have been signed out. You can now sign in.",
  });
}
