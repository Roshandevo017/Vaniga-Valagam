import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { processPublicCheckout } from "@/lib/shop/public-service";
import { getCustomerServerSession } from "@/lib/auth/session";

const CHECKOUT_WINDOW_MS = 60 * 1000;
const CHECKOUT_MAX_REQUESTS = 10;

export async function POST(req, { params }) {
  try {
    const { businessSlug } = await params;
    const clientIp = getClientIp(req);
    const rate = checkRateLimit(
      `pub:checkout:${clientIp}:${String(businessSlug || "").toLowerCase()}`,
      { maxRequests: CHECKOUT_MAX_REQUESTS, windowMs: CHECKOUT_WINDOW_MS }
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many checkout attempts. Please wait a moment and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
    }

    const idempotencyKey =
      req.headers.get("x-idempotency-key") || body?.idempotencyKey || null;

    const session = await getCustomerServerSession();
    if (!session?.authenticated || session.impersonation?.active) {
      return NextResponse.json(
        { ok: false, error: "Please sign in to complete your purchase." },
        { status: 401 }
      );
    }

    const result = await processPublicCheckout(businessSlug, {
      ...body,
      idempotencyKey,
    }, session);

    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, data: result.data }, { status: result.status });
  } catch (error) {
    console.error("POST /api/v1/public/shop/[businessSlug]/checkout error:", error);
    return NextResponse.json({ ok: false, error: "Checkout failed. Please try again." }, { status: 500 });
  }
}
