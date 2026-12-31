import { assertSuperAdminSession } from "@/lib/admin/service";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getSanitizedEmailStatus } from "@/lib/email/config";
import {
  getEmailLogs,
  getLastEmailError,
  sendTransactionalEmail,
} from "@/lib/email/service";
import { EMAIL_TEMPLATE_NAMES } from "@/lib/email/templates";

export async function GET() {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  return apiSuccess({
    status: getSanitizedEmailStatus({ lastError: getLastEmailError() }),
    supportedTemplates: EMAIL_TEMPLATE_NAMES,
    recentLogs: getEmailLogs(25),
  });
}

export async function POST(request) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const template = String(body?.template || "registration").trim();
  if (!EMAIL_TEMPLATE_NAMES.includes(template)) {
    return apiError(
      "VALIDATION_ERROR",
      `template must be one of: ${EMAIL_TEMPLATE_NAMES.join(", ")}`,
      422
    );
  }

  const toEmail = String(body?.toEmail || session.user.email || "").trim();
  const result = await sendTransactionalEmail({
    toEmail,
    toName: String(body?.toName || session.user.fullName || "Test Recipient"),
    template,
    variables: {
      ownerName: body?.variables?.ownerName || session.user.fullName || "Owner",
      businessName: body?.variables?.businessName || "Vaniga Valagam Demo Store",
      planName: body?.variables?.planName || "Standard Plan",
      daysRemaining: body?.variables?.daysRemaining ?? 2,
      expiryDate: body?.variables?.expiryDate || "2026-12-31",
      trialEndsAt: body?.variables?.trialEndsAt || "2026-12-31",
      amount: body?.variables?.amount ?? 999,
      currency: body?.variables?.currency || "INR",
      billingCycle: body?.variables?.billingCycle || "MONTHLY",
      paymentReference: body?.variables?.paymentReference || "TEST-REF-001",
      validUntil: body?.variables?.validUntil || "2027-01-31",
      reason: body?.variables?.reason || "Test failure simulation",
    },
    dedupeKey: body?.dedupeKey || undefined,
    actorUserId: session.user.id,
  });

  const providerStatus = getSanitizedEmailStatus({
    lastError: result.ok ? getLastEmailError() : result.error || getLastEmailError(),
  });

  if (!result.ok) {
    return apiError(
      "EMAIL_SEND_FAILED",
      providerStatus.lastError || "Failed to send test email.",
      result.statusCode || 502
    );
  }

  return apiSuccess({
    ...result,
    providerStatus,
  });
}
