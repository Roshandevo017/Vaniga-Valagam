import { cookies } from "next/headers";
import { AUTH_CONFIG } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/crypto";
import {
  apiSuccess,
  clearCustomerSessionCookie,
  isHttpsRequest,
} from "@/lib/auth/session";
import { revokeSessionId } from "@/lib/auth/store";

export async function POST(request) {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_CONFIG.customerSessionCookieName)?.value;

  if (token) {
    const verified = verifySessionToken(token);
    if (verified.valid && verified.payload?.jti) {
      await revokeSessionId(verified.payload.jti, {
        userId: verified.payload.sub || null,
        roleCode: verified.payload.role || "CUSTOMER",
        businessId: null,
      });
    }
  }

  const response = apiSuccess({ loggedOut: true, sessionType: "CUSTOMER" });
  return clearCustomerSessionCookie(response, isHttpsRequest(request));
}
