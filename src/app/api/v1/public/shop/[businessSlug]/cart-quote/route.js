import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { quotePublicCartAndTax } from "@/lib/shop/public-service";

export async function POST(req, { params }) {
  try {
    const { businessSlug } = await params;
    const ip = getClientIp(req);
    const rl = checkRateLimit(`pub:cart:${businessSlug}:${ip}`, { maxRequests: 60, windowMs: 60_000 });
    if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSeconds);
    const body = await req.json().catch(() => ({}));
    const result = await quotePublicCartAndTax(businessSlug, body);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, data: result.data });
  } catch (err) {
    if (err?.code === "ECONNRESET" || err?.name === "AbortError") {
      return new NextResponse(null, { status: 499 });
    }
    console.error("POST cart-quote error:", err);
    return NextResponse.json({ ok: false, error: "Unable to quote cart." }, { status: 500 });
  }
}
