import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/auth/rateLimit";
import { getGlobalMessagingConfig } from "@/lib/messaging/configStore";
import { verifyMetaSignature } from "@/lib/messaging/crypto";
import { processWhatsAppWebhookPayload } from "@/lib/messaging/engine";
import { verifyWhatsAppWebhookChallenge } from "@/lib/messaging/providers/whatsapp";

const WHATSAPP_WEBHOOK_RATE_LIMIT = {
  maxRequests: 120,
  windowMs: 60_000,
};

/**
 * Meta WhatsApp Cloud API Webhook Verification (GET).
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  try {
    const { config } = await getGlobalMessagingConfig({ includeSecrets: true });
    const expectedToken =
      config.whatsapp?.webhookVerifyToken ||
      process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN ||
      "";

    const verified = verifyWhatsAppWebhookChallenge({
      mode,
      token,
      challenge,
      expectedToken,
    });

    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: verified.status });
    }
    return new NextResponse(verified.challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  } catch (err) {
    console.error("GET /api/v1/webhooks/whatsapp failed:", err);
    return NextResponse.json({ error: "Webhook verification error." }, { status: 500 });
  }
}

/**
 * Meta WhatsApp Cloud API Webhook Receiver (POST).
 * Enforces mandatory X-Hub-Signature-256 verification (fail-closed).
 */
export async function POST(request) {
  const clientIp = getClientIp(request);
  const rl = checkRateLimit(
    `webhook:whatsapp:${clientIp}`,
    WHATSAPP_WEBHOOK_RATE_LIMIT
  );
  if (!rl.allowed) {
    return rateLimitExceededResponse(
      rl.retryAfterSeconds,
      "Too many webhook requests. Please retry later."
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256") || "";

  try {
    const { config } = await getGlobalMessagingConfig({ includeSecrets: true });
    const appSecret = String(
      config.whatsapp?.appSecret || process.env.WHATSAPP_APP_SECRET || ""
    ).trim();

    if (!appSecret) {
      return NextResponse.json(
        { error: "WhatsApp webhook secret is not configured." },
        { status: 503 }
      );
    }

    if (!signature) {
      return NextResponse.json(
        { error: "Missing webhook signature." },
        { status: 401 }
      );
    }

    const valid = verifyMetaSignature(rawBody, signature, appSecret);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 401 }
      );
    }

    let payload = {};
    try {
      payload = JSON.parse(rawBody || "{}");
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const result = await processWhatsAppWebhookPayload(payload);
    return NextResponse.json({ received: true, ...result }, { status: 200 });
  } catch (err) {
    console.error("POST /api/v1/webhooks/whatsapp failed:", err);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
