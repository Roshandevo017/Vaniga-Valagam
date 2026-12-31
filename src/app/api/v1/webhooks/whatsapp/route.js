import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/auth/rateLimit";
import { resolveWhatsAppWebhookCredentials } from "@/lib/messaging/configStore";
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
    const { verifyTokens } = await resolveWhatsAppWebhookCredentials();
    if (!verifyTokens || verifyTokens.length === 0) {
      return NextResponse.json(
        { error: "Webhook verification token is not configured." },
        { status: 503 }
      );
    }

    let verified = { ok: false, status: 403, error: "Invalid webhook verify token." };
    for (const expectedToken of verifyTokens) {
      const attempt = verifyWhatsAppWebhookChallenge({
        mode,
        token,
        challenge,
        expectedToken,
      });
      if (attempt.ok) {
        verified = attempt;
        break;
      }
    }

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
 * Enforces mandatory X-Hub-Signature-256 verification (fail-closed)
 * across global and custom business WhatsApp credentials.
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
    const { appSecrets, phoneNumberToBusiness } = await resolveWhatsAppWebhookCredentials();
    const appSecret = appSecrets?.[0]?.secret || "";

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

    const matchedSecret = appSecrets.find((entry) =>
      verifyMetaSignature(rawBody, signature, entry.secret)
    );
    if (!matchedSecret) {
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

    let scopedBusinessId = matchedSecret.businessId || null;
    if (!scopedBusinessId) {
      const firstPhoneNumberId =
        payload?.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id;
      if (firstPhoneNumberId && phoneNumberToBusiness.has(String(firstPhoneNumberId).trim())) {
        scopedBusinessId = phoneNumberToBusiness.get(String(firstPhoneNumberId).trim());
      }
    }

    const result = await processWhatsAppWebhookPayload(payload, { scopedBusinessId });
    return NextResponse.json({ received: true, ...result }, { status: 200 });
  } catch (err) {
    console.error("POST /api/v1/webhooks/whatsapp failed:", err);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
