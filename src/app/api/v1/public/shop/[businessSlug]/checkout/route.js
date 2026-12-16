import { NextResponse } from "next/server";
import { processPublicCheckout } from "@/lib/shop/public-service";
import { getCustomerServerSession } from "@/lib/auth/session";

const CHECKOUT_WINDOW_MS = 60 * 1000;
const CHECKOUT_MAX_REQUESTS = 10;
const checkoutRateBuckets = new Map();

function getClientIp(req) {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

function checkCheckoutRateLimit(key) {
  const now = Date.now();
  const entry = checkoutRateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    checkoutRateBuckets.set(key, { count: 1, resetAt: now + CHECKOUT_WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }
  if (entry.count >= CHECKOUT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfter: 0 };
}

export async function POST(req, { params }) {
  try {
    const { businessSlug } = await params;
    const clientIp = getClientIp(req);
    const rate = checkCheckoutRateLimit(`${clientIp}:${String(businessSlug || "").toLowerCase()}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many checkout attempts. Please wait a moment and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfter) },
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
