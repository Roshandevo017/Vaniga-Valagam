import { normalizeRequestHost } from "@/lib/shop/domain";

export function HEAD(request) {
  const host = normalizeRequestHost(request.headers.get("x-forwarded-host") || request.headers.get("host"));
  return new Response(null, { status: 204, headers: {
    "Cache-Control": "no-store", "X-Storefront-Host": host,
  } });
}
