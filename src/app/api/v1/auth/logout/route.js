import { cookies } from "next/headers";
import { AUTH_CONFIG } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/crypto";
import { apiSuccess, clearSessionCookie } from "@/lib/auth/session";
import { revokeSessionId } from "@/lib/auth/store";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_CONFIG.sessionCookieName)?.value;

  if (token) {
    const verified = verifySessionToken(token);
    if (verified.valid && verified.payload?.jti) {
      revokeSessionId(verified.payload.jti);
    }
  }

  const response = apiSuccess({ loggedOut: true });
  return clearSessionCookie(response);
}
