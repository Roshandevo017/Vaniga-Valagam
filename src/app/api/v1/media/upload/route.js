import { USER_ROLES } from "@/lib/auth/rbac";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import {
  getSupportAttachmentStorage,
  MAX_ATTACHMENT_BYTES,
  verifyFileSignature,
} from "@/lib/support/attachmentStorage";

const PLATFORM_MEDIA_SCOPE_ID = "00000000-0000-0000-0000-000000000000";

const IMAGE_MIME_TO_EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function POST(request) {
  const session = await getServerSession();
  if (!session?.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const isSuperAdmin = Boolean(
    session.user?.role === USER_ROLES.SUPER_ADMIN || session.hasSuperAdminAccess
  );

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return apiError("INVALID_FORM_DATA", "Expected multipart/form-data upload.", 400);
  }

  const requestedBusinessId = formData.get("businessId");
  let targetBusinessId = session.business?.id || null;

  if (isSuperAdmin) {
    if (
      typeof requestedBusinessId === "string" &&
      requestedBusinessId.trim() &&
      isValidUuid(requestedBusinessId.trim())
    ) {
      targetBusinessId = requestedBusinessId.trim();
    } else if (!targetBusinessId) {
      targetBusinessId = PLATFORM_MEDIA_SCOPE_ID;
    }
  }

  if (!targetBusinessId) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }

  const file = formData.get("file");
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
    return apiError("VALIDATION_ERROR", "Image file is required.", 422);
  }

  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
    return apiError(
      "VALIDATION_ERROR",
      "Image must be between 1 byte and 2 MB.",
      422
    );
  }

  const mimeType = String(file.type || "").toLowerCase();
  const ext = IMAGE_MIME_TO_EXT[mimeType];
  if (!ext) {
    return apiError(
      "VALIDATION_ERROR",
      "Only PNG, JPG, WEBP, or GIF images are allowed.",
      422
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!verifyFileSignature(buffer, ext)) {
      return apiError(
        "VALIDATION_ERROR",
        "Uploaded file content does not match its declared image format.",
        422
      );
    }

    const storage = getSupportAttachmentStorage();
    const stored = await storage.save({
      businessId: targetBusinessId,
      ext,
      buffer,
    });

    return apiSuccess(
      {
        imageUrl: `/api/v1/public/shop/media/${targetBusinessId}/${stored.fileName}`,
        fileName: stored.fileName,
        mimeType,
        size: stored.size,
        storageMode: stored.storageMode || "LOCAL_EPHEMERAL",
        persistent: Boolean(stored.persistent),
      },
      201
    );
  } catch (err) {
    console.error("POST /api/v1/media/upload failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to store image.", 500);
  }
}
