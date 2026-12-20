import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { createBackupOrRecoveryRecord, getBackupAndRecoveryStatus } from "@/lib/admin/monitoringService";
import { withApiTelemetry } from "@/lib/admin/platformConfigStore";

export const GET = withApiTelemetry("MONITORING", "/api/v1/admin/backups", async () => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  try {
    return apiSuccess(await getBackupAndRecoveryStatus());
  } catch (err) {
    console.error("GET /api/v1/admin/backups failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load backups.", 500);
  }
});

export const POST = withApiTelemetry("MONITORING", "/api/v1/admin/backups", async (request) => {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);
  let body;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); }
  try {
    const res = await createBackupOrRecoveryRecord(session, body);
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res, 201);
  } catch (err) {
    console.error("POST /api/v1/admin/backups failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to process backup action.", 500);
  }
});
