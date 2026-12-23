import { NextResponse } from "next/server";
import { handleRazorpayWebhookEvent } from "@/lib/subscription/service";

export async function POST(request) {
  let rawBody;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to read webhook body." },
      { status: 400 }
    );
  }

  const signature = request.headers.get("x-razorpay-signature") || "";
  const eventId = request.headers.get("x-razorpay-event-id") || "";

  if (!signature) {
    return NextResponse.json(
      { ok: false, error: "Missing X-Razorpay-Signature header." },
      { status: 401 }
    );
  }

  try {
    const result = await handleRazorpayWebhookEvent({
      rawBody,
      signature,
      eventId,
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, code: result.code, error: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        status: result.status,
        duplicate: Boolean(result.duplicate),
        event: result.event || null,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("POST /api/v1/webhooks/razorpay error:", err?.message || err);
    return NextResponse.json(
      { ok: false, error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
