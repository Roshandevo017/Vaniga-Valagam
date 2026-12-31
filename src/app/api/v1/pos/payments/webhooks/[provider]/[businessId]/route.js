import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isValidUuid } from "@/lib/branch/service";
import { getBusinessPaymentConfig } from "@/lib/payments/merchant/configStore";
import { applyVerifiedWebhookToIntent } from "@/lib/payments/merchant/intentService";
import { createMerchantPaymentAdapter } from "@/lib/payments/merchant/providers";
import {
  claimWebhookEvent,
  completeWebhookEvent,
  failWebhookEvent,
} from "@/lib/payments/webhookStore";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";
import {
  safeRecordMerchantProviderError,
  safeRecordMerchantWebhookSecurityEvent,
} from "@/lib/admin/merchantPaymentGovernance";
import { getMerchantPaymentMigrationState } from "@/lib/payments/merchant/migrationState";
import { recordNormalizedWebhookEvent } from "@/lib/payments/merchant/normalizedStore";

const MAX_WEBHOOK_AGE_SECONDS = 600; // 10-minute replay protection window

export const POST = withApiTelemetry("MERCHANT_PAYMENTS", "/api/v1/pos/payments/webhooks", async function POST(request, context) {
  const startedAt = Date.now();
  const { provider, businessId } = await context.params;
  const normProvider = String(provider || "").trim().toUpperCase();

  if (!isValidUuid(businessId)) {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_BUSINESS", message: "Invalid business identifier." } },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  if (!rawBody) {
    return NextResponse.json(
      { success: false, error: { code: "EMPTY_BODY", message: "Webhook body is empty." } },
      { status: 400 }
    );
  }

  const signature =
    request.headers.get("x-razorpay-signature") ||
    request.headers.get("x-verify") ||
    request.headers.get("x-webhook-signature") ||
    "";

  if (!signature) {
    safeRecordMerchantWebhookSecurityEvent({
      eventType: "MERCHANT_WEBHOOK_MISSING_SIGNATURE",
      severity: "MEDIUM",
      businessId,
      summary: `Missing webhook signature header on ${normProvider} webhook for business ${businessId}`,
      metadata: { provider: normProvider },
    });
    return NextResponse.json(
      { success: false, error: { code: "MISSING_SIGNATURE", message: "Webhook signature header missing." } },
      { status: 401 }
    );
  }

  let bizConfig;
  try {
    bizConfig = (await getBusinessPaymentConfig(businessId, { includeSecrets: true })).config;
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "CONFIG_ERROR", message: "Unable to load merchant config." } },
      { status: 503 }
    );
  }

  if (!bizConfig?.merchant || bizConfig.merchant.provider !== normProvider) {
    return NextResponse.json(
      { success: false, error: { code: "PROVIDER_MISMATCH", message: "Provider does not match business configuration." } },
      { status: 403 }
    );
  }

  const adapter = createMerchantPaymentAdapter({
    provider: normProvider,
    environment: bizConfig.merchant.environment,
    credentials: bizConfig.merchant,
  });

  if (!adapter.verifyWebhookSignature({ rawBody, signature })) {
    safeRecordMerchantWebhookSecurityEvent({
      eventType: "MERCHANT_WEBHOOK_INVALID_SIGNATURE",
      severity: "HIGH",
      businessId,
      summary: `Invalid ${normProvider} webhook signature rejected for business ${businessId}`,
      metadata: { provider: normProvider },
    });
    return NextResponse.json(
      { success: false, error: { code: "INVALID_SIGNATURE", message: "Webhook signature verification failed." } },
      { status: 401 }
    );
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "Webhook payload must be valid JSON." } },
      { status: 400 }
    );
  }

  // Timestamp replay check if provided by provider
  const eventTimestamp = Number(payload?.created_at || payload?.timestamp || 0);
  if (eventTimestamp > 0) {
    const tsMs = eventTimestamp > 1e12 ? eventTimestamp : eventTimestamp * 1000;
    if (Math.abs(Date.now() - tsMs) > MAX_WEBHOOK_AGE_SECONDS * 1000) {
      safeRecordMerchantWebhookSecurityEvent({
        eventType: "MERCHANT_WEBHOOK_REPLAY_REJECTED",
        severity: "MEDIUM",
        businessId,
        summary: `Stale/replayed ${normProvider} webhook rejected for business ${businessId}`,
        metadata: { provider: normProvider, eventTimestamp },
      });
      return NextResponse.json(
        { success: false, error: { code: "STALE_WEBHOOK", message: "Webhook timestamp outside allowed window." } },
        { status: 401 }
      );
    }
  }

  const eventName = String(payload?.event || "payment.updated");
  const eventId =
    request.headers.get("x-razorpay-event-id") ||
    payload?.event_id ||
    crypto.createHash("sha256").update(rawBody).digest("hex");

  const eventKey = `POS_WH:${businessId}:${normProvider}:${eventId}`;

  const qrEntity = payload?.payload?.qr_code?.entity || null;
  const paymentEntity = payload?.payload?.payment?.entity || null;

  const providerRef = qrEntity?.id || paymentEntity?.order_id || payload?.providerRef || null;
  const providerPaymentId = paymentEntity?.id || payload?.providerPaymentId || null;
  const amount =
    paymentEntity?.amount !== undefined
      ? Number(paymentEntity.amount) / 100
      : payload?.amount !== undefined
      ? Number(payload.amount)
      : NaN;
  const currency = String(paymentEntity?.currency || payload?.currency || "INR").toUpperCase();

  let claim;
  try {
    claim = await claimWebhookEvent({
      eventKey,
      eventName,
      orderId: providerRef,
      paymentId: providerPaymentId,
      provider: normProvider,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "IDEMPOTENCY_ERROR", message: "Unable to claim webhook event." } },
      { status: 503 }
    );
  }

  if (!claim.claimed) {
    try {
      const mig = await getMerchantPaymentMigrationState();
      if (mig.state.dualWriteEnabled) {
        await recordNormalizedWebhookEvent({
          businessId,
          provider: normProvider,
          providerEventId: `${eventId}:dup:${Date.now()}`,
          eventType: eventName,
          status: "DUPLICATE",
          providerRef,
          latencyMs: Date.now() - startedAt,
          processedAt: new Date().toISOString(),
        });
      }
    } catch {
      // non-blocking
    }
    return NextResponse.json({ success: true, duplicate: true, status: claim.status });
  }

  try {
    const isFailure =
      eventName.toLowerCase().includes("failed") ||
      String(paymentEntity?.status || "").toLowerCase() === "failed";
    const status = isFailure ? "FAILED" : "SUCCESS";

    const updateRes = await applyVerifiedWebhookToIntent({
      businessId,
      provider: normProvider,
      providerRef,
      providerPaymentId,
      amount,
      currency,
      status,
      failureReason: paymentEntity?.error_description || null,
    });

    await completeWebhookEvent({
      eventKey,
      eventName,
      orderId: providerRef,
      paymentId: providerPaymentId,
      provider: normProvider,
      outcome: updateRes.ok ? (updateRes.duplicate ? "DUPLICATE_INTENT" : status) : updateRes.code,
    });

    // Safely await dual-write telemetry into normalized merchant_webhook_events
    try {
      const mig = await getMerchantPaymentMigrationState();
      if (mig.state.dualWriteEnabled) {
        await recordNormalizedWebhookEvent({
          businessId,
          provider: normProvider,
          providerEventId: String(eventId),
          eventType: eventName,
          status: updateRes.ok ? (updateRes.duplicate ? "DUPLICATE" : "PROCESSED") : "FAILED",
          errorCode: updateRes.ok ? null : updateRes.code || "UPDATE_FAILED",
          errorMessage: updateRes.ok ? null : updateRes.message || null,
          latencyMs: Date.now() - startedAt,
          relatedIntentId: updateRes.intent?.id || null,
          providerRef,
          processedAt: new Date().toISOString(),
        });
      }
    } catch {
      // telemetry must never fail valid payment verification
    }

    if (!updateRes.ok) {
      return NextResponse.json(
        { success: false, error: { code: updateRes.code, message: updateRes.message } },
        { status: updateRes.status || 422 }
      );
    }

    return NextResponse.json({
      success: true,
      intentId: updateRes.intent.id,
      state: updateRes.intent.state,
      latePayment: Boolean(updateRes.latePayment),
      duplicate: Boolean(updateRes.duplicate),
    });
  } catch (err) {
    await failWebhookEvent({ eventKey, error: err?.message || "WEBHOOK_PROCESSING_FAILED" }).catch(() => null);
    safeRecordMerchantProviderError({
      errorType: "WEBHOOK_PROCESSING_FAILED",
      message: `${normProvider} webhook error: ${err?.message || "unknown"}`,
      path: "/api/v1/pos/payments/webhooks",
      statusCode: 500,
    });
    return NextResponse.json(
      { success: false, error: { code: "WEBHOOK_FAILED", message: "Failed to process verified webhook." } },
      { status: 500 }
    );
  }
});
