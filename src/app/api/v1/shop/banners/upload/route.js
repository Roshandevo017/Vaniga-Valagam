import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { getOnlineShopEntitlement } from "@/lib/shop/entitlement";
import { getShopPermissionsForSession } from "@/lib/shop/service";
import {
  getSupportAttachmentStorage,
  MAX_ATTACHMENT_BYTES,
  verifyFileSignature,
} from "@/lib/support/attachmentStorage";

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
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "Active business context required.", 403);
  }
  const perms = getShopPermissionsForSession(session);
  if (!perms.canManageSettings) {
    return apiError("FORBIDDEN", "Only Business Owner or Admin can upload banner images.", 403);
  }

  const entitlement = await getOnlineShopEntitlement(session.business.id);
  if (!entitlement.allowed) {
    return apiError(
      "ENTITLEMENT_REQUIRED",
      "Your current subscription plan does not include the Online Shop feature.",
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
    return apiError("VALIDATION_ERROR", "Banner image file is required.", 422);
  }

  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
    return apiError(
      "VALIDATION_ERROR",
      "Banner image must be between 1 byte and 2 MB.",
      422
    );
  }

  const mimeType = String(file.type || "").toLowerCase();
  const ext = IMAGE_MIME_TO_EXT[mimeType];
  if (!ext) {
    return apiError(
      "VALIDATION_ERROR",
      "Only PNG, JPG, WEBP, or GIF banner images are allowed.",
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
      businessId: session.business.id,
      ext,
      buffer,
    });

    return apiSuccess(
      {
        imageUrl: `/api/v1/public/shop/media/${session.business.id}/${stored.fileName}`,
        fileName: stored.fileName,
        mimeType,
        size: stored.size,
        storageMode: stored.storageMode || "LOCAL_EPHEMERAL",
        persistent: Boolean(stored.persistent),
      },
      201
    );
  } catch (err) {
    console.error("POST /api/v1/shop/banners/upload failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to store banner image.", 500);
  }
}
