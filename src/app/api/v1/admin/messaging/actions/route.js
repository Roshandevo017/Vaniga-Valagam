import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { USER_ROLES } from "@/lib/auth/rbac";
import {
  getGlobalMessagingConfig,
  saveMessagingTemplate,
  syncWhatsAppTemplateStatuses,
} from "@/lib/messaging/configStore";
import { processRetryQueue } from "@/lib/messaging/engine";
import { checkWhatsAppProviderHealth } from "@/lib/messaging/providers/whatsapp";
import { checkSmsProviderHealth } from "@/lib/messaging/providers/sms";

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (session.user?.role !== USER_ROLES.SUPER_ADMIN) {
    return apiError("FORBIDDEN", "Super Admin access required.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const action = String(body?.action || "").toUpperCase();

  try {
    if (action === "HEALTH_CHECK") {
      const { config } = await getGlobalMessagingConfig({ includeSecrets: true });
      const [whatsapp, sms] = await Promise.all([
        checkWhatsAppProviderHealth(config.whatsapp),
        Promise.resolve(checkSmsProviderHealth(config.sms)),
      ]);
      return apiSuccess({ whatsapp, sms });
    }

    if (action === "SYNC_META_TEMPLATES") {
      const res = await syncWhatsAppTemplateStatuses(session, null);
      if (!res.ok) return apiError(res.status || "SYNC_FAILED", res.error || "Sync failed.", 400);
      return apiSuccess(res);
    }

    if (action === "PROCESS_RETRY_QUEUE") {
      const res = await processRetryQueue({ businessId: null, limit: Number(body.limit) || 30 });
      return apiSuccess(res);
    }

    if (action === "SAVE_GLOBAL_TEMPLATE") {
      const res = await saveMessagingTemplate(session, body, { scope: "GLOBAL" });
      if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
      return apiSuccess(res);
    }

    return apiError("VALIDATION_ERROR", `Unsupported action: ${action}`, 422);
  } catch (err) {
    console.error("POST /api/v1/admin/messaging/actions failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to execute messaging admin action.", 500);
  }
}
