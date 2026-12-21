import { NextResponse } from "next/server";
import { normalizeRequestHost } from "@/lib/shop/domain";

export function HEAD(request) {
  const host = normalizeRequestHost(request.headers.get("x-forwarded-host") || request.headers.get("host"));
  return new Response(null, { status: 204, headers: {
    "Cache-Control": "no-store", "X-Storefront-Host": host,
  } });
}

export function GET(request) {
  const host = normalizeRequestHost(request.headers.get("x-forwarded-host") || request.headers.get("host"));
  return NextResponse.json(
    { success: true, data: { status: "healthy", host } },
    { status: 200, headers: { "Cache-Control": "no-store", "X-Storefront-Host": host } }
  );
}
