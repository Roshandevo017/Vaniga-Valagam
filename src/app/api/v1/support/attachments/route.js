import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { canManageBusinessSupport } from "@/lib/admin/support";
import {
  getSupportAttachmentStorage,
  MAX_ATTACHMENT_BYTES,
  validateAttachmentUpload,
} from "@/lib/support/attachmentStorage";

export async function POST(request) {
  const session = await getServerSession();
  if (!session?.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  if (!canManageBusinessSupport(session)) {
    return apiError(
      "FORBIDDEN",
      "You do not have permission to upload support attachments.",
      403
    );
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return apiError("INVALID_FORM_DATA", "Expected multipart/form-data upload.", 400);
  }

  const file = formData.get("file");
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
    return apiError("VALIDATION_ERROR", "Attachment file is required.", 422);
  }

  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
    return apiError(
      "VALIDATION_ERROR",
      "Attachment must be between 1 byte and 2 MB.",
      422
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateAttachmentUpload({ file, buffer });
    if (!validation.ok) {
      return apiError(validation.code, validation.message, validation.status);
    }

    const storage = getSupportAttachmentStorage();
    const stored = await storage.save({
      businessId: session.business.id,
      ext: validation.ext,
      buffer,
    });

    return apiSuccess(
      {
        attachmentUrl: stored.attachmentUrl,
        fileName: validation.originalName,
        mimeType: validation.mimeType,
        size: stored.size,
        storageMode: stored.storageMode || "LOCAL_EPHEMERAL",
        persistent: Boolean(stored.persistent),
      },
      201
    );
  } catch (err) {
    console.error("POST /api/v1/support/attachments failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to store support attachment.", 500);
  }
}
