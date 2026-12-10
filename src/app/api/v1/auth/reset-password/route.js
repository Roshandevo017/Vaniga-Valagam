import { apiError, apiSuccess } from "@/lib/auth/session";
import { confirmFirebasePasswordReset } from "@/lib/firebase/authRest";

export async function POST(request) {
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

  return apiSuccess({
    message: "Your password has been updated. You can now sign in.",
  });
}
