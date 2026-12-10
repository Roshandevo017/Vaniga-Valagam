import { NextResponse } from "next/server";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  authorizeAttachmentOperation,
  getSupportAttachmentStorage,
} from "@/lib/support/attachmentStorage";

export async function GET(_request, context) {
  const session = await getServerSession();
  const { businessId, fileName } = await context.params;

  let auth;
  try {
    auth = await authorizeAttachmentOperation({
      session,
      businessId,
      fileName,
      action: "read",
    });
  } catch (err) {
    console.error("GET /api/v1/support/attachments authorization failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to verify attachment access.", 500);
  }

  if (!auth.ok) {
    return apiError(auth.code, auth.message, auth.status);
  }

  try {
    const storage = getSupportAttachmentStorage();
    const file = await storage.read({ businessId, fileName });

    return new NextResponse(file.data, {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "private, max-age=300",
        "Content-Disposition": `${file.ext === "txt" || file.ext === "pdf" ? "attachment" : "inline"}; filename="${fileName}"`,
      },
    });
  } catch (err) {
    if (err?.code === "ENOENT") {
      return apiError("NOT_FOUND", "Attachment not found.", 404);
    }
    if (err?.status && err?.code) {
      return apiError(err.code, err.message, err.status);
    }
    console.error("GET /api/v1/support/attachments read failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to read attachment.", 500);
  }
}

export async function DELETE(_request, context) {
  const session = await getServerSession();
  const { businessId, fileName } = await context.params;

  let auth;
  try {
    auth = await authorizeAttachmentOperation({
      session,
      businessId,
      fileName,
      action: "delete",
    });
  } catch (err) {
    console.error("DELETE /api/v1/support/attachments authorization failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to verify attachment deletion.", 500);
  }

  if (!auth.ok) {
    return apiError(auth.code, auth.message, auth.status);
  }

  try {
    const storage = getSupportAttachmentStorage();
    const res = await storage.remove({ businessId, fileName });
    if (res.notFound) {
      return apiError("NOT_FOUND", "Attachment not found.", 404);
    }
    return apiSuccess({ deleted: true, fileName });
  } catch (err) {
    if (err?.status && err?.code) {
      return apiError(err.code, err.message, err.status);
    }
    console.error("DELETE /api/v1/support/attachments failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to delete attachment.", 500);
  }
}
