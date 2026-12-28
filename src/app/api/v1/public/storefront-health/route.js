import { NextResponse } from "next/server";
import { normalizeRequestHost } from "@/lib/shop/domain";

function getTrustedHost(request) {
  const trustProxy =
    String(process.env.TRUST_PROXY || "").trim().toLowerCase() === "true";
  return normalizeRequestHost(
    trustProxy
      ? request.headers.get("x-forwarded-host") || request.headers.get("host")
      : request.headers.get("host")
  );
}

export function HEAD(request) {
  const host = getTrustedHost(request);
  return new Response(null, { status: 204, headers: {
    "Cache-Control": "no-store", "X-Storefront-Host": host,
  } });
}

export function GET(request) {
  const host = getTrustedHost(request);
  return NextResponse.json(
    { success: true, data: { status: "healthy", host } },
    { status: 200, headers: { "Cache-Control": "no-store", "X-Storefront-Host": host } }
  );
}
