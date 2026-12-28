import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { USER_ROLES } from "@/lib/auth/rbac";
import {
  canAccessBusinessSupport,
  canManageBusinessSupport,
} from "@/lib/admin/support";

export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_MIME_TO_EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "text/plain": "txt",
};

export const ALLOWED_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "pdf",
  "txt",
]);

export const EXT_TO_MIME = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
};

const UUID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i;
const SAFE_FILENAME_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})\.(png|jpg|jpeg|webp|gif|pdf|txt)$/i;

function getStorageRoot() {
  return path.resolve(process.cwd(), ".storage", "support-attachments");
}

export function isValidAttachmentSegments(businessId, fileName) {
  return (
    UUID_REGEX.test(String(businessId || "")) &&
    SAFE_FILENAME_REGEX.test(String(fileName || ""))
  );
}

export function buildAttachmentUrl(businessId, fileName) {
  return `/api/v1/support/attachments/${businessId}/${fileName}`;
}

export function resolveSafeLocalAttachmentPath(businessId, fileName) {
  if (!isValidAttachmentSegments(businessId, fileName)) {
    const err = new Error("Invalid attachment path.");
    err.status = 400;
    err.code = "BAD_REQUEST";
    throw err;
  }

  const root = getStorageRoot();
  const businessDir = path.resolve(root, businessId);
  const fullPath = path.resolve(businessDir, fileName);

  if (
    !businessDir.startsWith(root + path.sep) ||
    !fullPath.startsWith(businessDir + path.sep)
  ) {
    const err = new Error("Invalid attachment path.");
    err.status = 400;
    err.code = "BAD_REQUEST";
    throw err;
  }

  return { root, businessDir, fullPath };
}

/**
 * Verifies actual file magic bytes / content signature against the expected extension.
 */
export function verifyFileSignature(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false;
  const normalizedExt = String(ext || "").toLowerCase();

  if (normalizedExt === "png") {
    const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (buffer.length < pngSig.length) return false;
    return pngSig.every((b, idx) => buffer[idx] === b);
  }

  if (normalizedExt === "jpg" || normalizedExt === "jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (normalizedExt === "gif") {
    if (buffer.length < 6) return false;
    const hdr = buffer.subarray(0, 6).toString("ascii");
    return hdr === "GIF87a" || hdr === "GIF89a";
  }

  if (normalizedExt === "webp") {
    if (buffer.length < 12) return false;
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }

  if (normalizedExt === "pdf") {
    if (buffer.length < 5) return false;
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }

  if (normalizedExt === "txt") {
    for (let i = 0; i < buffer.length; i += 1) {
      const byte = buffer[i];
      if (
        byte === 0x00 ||
        (byte >= 0x01 && byte <= 0x08) ||
        byte === 0x0b ||
        byte === 0x0c ||
        (byte >= 0x0e && byte <= 0x1f)
      ) {
        return false;
      }
    }
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(buffer);
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

export function validateAttachmentUpload({ file, buffer }) {
  if (!file || typeof file === "string" || !Buffer.isBuffer(buffer)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Attachment file is required." };
  }

  if (buffer.length <= 0 || buffer.length > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Attachment must be between 1 byte and 2 MB.",
    };
  }

  const mimeType = String(file.type || "").toLowerCase().trim();
  const mappedExt = ALLOWED_MIME_TO_EXT[mimeType];
  const originalName = path.basename(String(file.name || "attachment"));
  const rawExt = path.extname(originalName).replace(/^\./, "").toLowerCase();

  if (!mappedExt || !rawExt || !ALLOWED_EXTENSIONS.has(rawExt)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Unsupported file type. Allowed: PNG, JPG, WEBP, GIF, PDF, TXT.",
    };
  }

  const extCompatible =
    rawExt === mappedExt ||
    (mappedExt === "jpg" && rawExt === "jpeg");
  if (!extCompatible) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "File extension does not match declared MIME type.",
    };
  }

  if (!verifyFileSignature(buffer, rawExt)) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: "File content signature does not match the allowed file type.",
    };
  }

  return {
    ok: true,
    ext: rawExt,
    mimeType,
    originalName,
  };
}

/**
 * Replaceable storage adapter interface for support attachments.
 * Future adapters (e.g., Firebase Storage or S3) implement the same
 * { save, read, remove } contract without changing ticket or API workflows.
 */
const localSupportAttachmentStorage = {
  async save({ businessId, ext, buffer }) {
    if (!UUID_REGEX.test(String(businessId || ""))) {
      throw new Error("Invalid businessId for attachment storage.");
    }
    const safeExt = String(ext || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(safeExt)) {
      throw new Error("Disallowed attachment extension.");
    }

    const fileName = `${crypto.randomUUID()}.${safeExt}`;
    const { businessDir, fullPath } = resolveSafeLocalAttachmentPath(
      businessId,
      fileName
    );
    const tmpPath = `${fullPath}.tmp-${crypto.randomUUID()}`;

    await fs.mkdir(businessDir, { recursive: true });
    try {
      await fs.writeFile(tmpPath, buffer, { flag: "wx" });
      await fs.rename(tmpPath, fullPath);
    } catch (err) {
      await fs.unlink(tmpPath).catch(() => {});
      throw err;
    }

    return {
      fileName,
      attachmentUrl: buildAttachmentUrl(businessId, fileName),
      size: buffer.length,
      storageMode: "LOCAL_EPHEMERAL",
      persistent: false,
    };
  },

  async read({ businessId, fileName }) {
    const { fullPath } = resolveSafeLocalAttachmentPath(businessId, fileName);
    const data = await fs.readFile(fullPath);
    const ext = path.extname(fileName).replace(/^\./, "").toLowerCase();
    return {
      data,
      ext,
      contentType: EXT_TO_MIME[ext] || "application/octet-stream",
    };
  },

  async remove({ businessId, fileName }) {
    const { fullPath } = resolveSafeLocalAttachmentPath(businessId, fileName);
    try {
      await fs.unlink(fullPath);
      return { deleted: true };
    } catch (err) {
      if (err?.code === "ENOENT") {
        return { deleted: false, notFound: true };
      }
      throw err;
    }
  },
};

export function getSupportAttachmentStorage() {
  return localSupportAttachmentStorage;
}

const Q_ATTACHMENT_REFERENCES = `
  query SupportAttachmentUsage($businessId: UUID!, $attachmentUrl: String!) {
    supportTickets(
      where: {
        _and: [
          { businessId: { eq: $businessId } }
          { attachmentUrl: { eq: $attachmentUrl } }
        ]
      }
    ) {
      id
      businessId
    }
    supportTicketMessages(
      where: {
        _and: [
          { businessId: { eq: $businessId } }
          { attachmentUrl: { eq: $attachmentUrl } }
        ]
      }
    ) {
      id
      ticketId
      businessId
      isInternalNote
    }
  }
`;

export function isInternalOnlyReferenceSet(refs) {
  const ticketRefs = refs?.supportTickets || [];
  const messageRefs = refs?.supportTicketMessages || [];
  return (
    ticketRefs.length === 0 &&
    messageRefs.length > 0 &&
    messageRefs.every((m) => Boolean(m.isInternalNote))
  );
}

export async function isInternalOnlySupportAttachment(
  businessId,
  fileName,
  graphql = executeAdminGraphql
) {
  if (!isValidAttachmentSegments(businessId, fileName)) {
    return false;
  }
  const attachmentUrl = buildAttachmentUrl(businessId, fileName);
  const refs = await graphql(Q_ATTACHMENT_REFERENCES, {
    businessId,
    attachmentUrl,
  });
  return isInternalOnlyReferenceSet(refs);
}

/**
 * Enforces RBAC, tenant ownership, and ticket/message linkage rules for
 * reading or deleting a stored support attachment.
 */
export async function authorizeAttachmentOperation({
  session,
  businessId,
  fileName,
  action = "read",
}) {
  if (!session?.authenticated) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Authentication required." };
  }

  if (!isValidAttachmentSegments(businessId, fileName)) {
    return { ok: false, status: 400, code: "BAD_REQUEST", message: "Invalid attachment path." };
  }

  const isSuperAdmin =
    session.user?.role === USER_ROLES.SUPER_ADMIN || Boolean(session.hasSuperAdminAccess);
  const sameBusiness = session.business?.id === businessId;
  const hasRead = sameBusiness && canAccessBusinessSupport(session);
  const hasWrite = sameBusiness && canManageBusinessSupport(session);

  if (action === "delete") {
    if (!isSuperAdmin && !hasWrite) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: "You do not have permission to delete this attachment.",
      };
    }
  } else if (!isSuperAdmin && !hasRead) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "You do not have permission to access this attachment.",
    };
  }

  const attachmentUrl = buildAttachmentUrl(businessId, fileName);
  const refs = await executeAdminGraphql(Q_ATTACHMENT_REFERENCES, {
    businessId,
    attachmentUrl,
  });

  const ticketRefs = refs?.supportTickets || [];
  const messageRefs = refs?.supportTicketMessages || [];
  const isReferenced = ticketRefs.length > 0 || messageRefs.length > 0;

  if (action === "delete" && isReferenced) {
    return {
      ok: false,
      status: 409,
      code: "ATTACHMENT_IN_USE",
      message: "Attachments linked to a support ticket or conversation cannot be deleted.",
    };
  }

  // Never allow business users to download an attachment that belongs solely to a private internal admin note.
  if (action === "read" && !isSuperAdmin && isInternalOnlyReferenceSet(refs)) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "You do not have permission to access this attachment.",
    };
  }

  return { ok: true, isReferenced };
}
