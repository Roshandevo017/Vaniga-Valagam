import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { resolvePublicProductByQrRef } from "@/lib/product/qrService";

export async function GET(request, context) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`public-qr:${ip}`, {
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return rateLimitExceededResponse(
      limit.retryAfterSeconds,
      "Too many QR lookups. Please wait a moment and try again."
    );
  }

  const { qrRef } = await context.params;
  try {
    const result = await resolvePublicProductByQrRef(qrRef);
    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: result.code,
            message: result.message,
          },
        },
        {
          status: result.status,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
            "X-Content-Type-Options": "nosniff",
          },
        }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: result.data,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/v1/public/qr/[qrRef] failed:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Unable to load product details right now.",
        },
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
