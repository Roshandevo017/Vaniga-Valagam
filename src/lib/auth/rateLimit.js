import { NextResponse } from "next/server";

/**
 * Process-local sliding-window rate limiter with bounded memory eviction.
 * Note: In multi-instance or serverless production deployments, replace or back
 * this with a distributed store (e.g., Redis) for cross-instance enforcement.
 */
const buckets = new Map();
const MAX_BUCKETS = 10_000;

export function isTrustedProxyEnabled() {
  return String(process.env.TRUST_PROXY || "").trim().toLowerCase() === "true";
}

export function getClientIp(request) {
  if (isTrustedProxyEnabled()) {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      const parts = forwarded
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) {
        // Prefer rightmost proxy-appended IP when behind a trusted proxy
        return parts[parts.length - 1];
      }
    }
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  }
  return request.ip || "direct";
}

function evictExpiredBuckets(now) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [k, v] of buckets.entries()) {
    if (now >= v.resetAt) {
      buckets.delete(k);
    }
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

export function checkRateLimit(key, { maxRequests = 10, windowMs = 60_000 } = {}) {
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || now >= entry.resetAt) {
    evictExpiredBuckets(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function rateLimitExceededResponse(retryAfterSeconds, message = "Too many requests. Please try again later.") {
  return NextResponse.json(
    { ok: false, error: { code: "RATE_LIMITED", message } },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    }
  );
}
