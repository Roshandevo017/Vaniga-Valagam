import { cookies } from "next/headers";
import { AUTH_CONFIG } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/crypto";
import { apiSuccess, clearSessionCookie, isHttpsRequest } from "@/lib/auth/session";
import { revokeSessionId } from "@/lib/auth/store";

export async function POST(request) {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_CONFIG.sessionCookieName)?.value;

  if (token) {
    const verified = verifySessionToken(token);
    if (verified.valid && verified.payload?.jti) {
      await revokeSessionId(verified.payload.jti, {
        userId: verified.payload.sub || null,
        roleCode: verified.payload.role || null,
        businessId: verified.payload.businessId || null,
      });
    }
  }

  const response = apiSuccess({ loggedOut: true, sessionType: "BUSINESS" });
  return clearSessionCookie(response, isHttpsRequest(request));
}
