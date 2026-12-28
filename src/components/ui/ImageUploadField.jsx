"use client";

import { useState } from "react";
import { Upload, X } from "lucide-react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function isPreviewableUrl(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  return /^https?:\/\//i.test(trimmed);
}

/**
 * Reusable image field that supports both pasting an image URL link and uploading an image file.
 */
export function ImageUploadField({
  label = "Image",
  value = "",
  onChange,
  placeholder = "https://... or upload image",
  disabled = false,
  maxLength = 500,
  uploadEndpoint = "/api/v1/media/upload",
  businessId = null,
  previewAlt = "Uploaded preview",
  labelClassName = "block text-xs font-semibold text-ink",
  inputClassName = "mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink",
  invalid = false,
  onUploadError,
  showPreview = true,
}) {
  const flash = useFlash();
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || disabled) return;

    const mime = String(file.type || "").toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(mime)) {
      const msg = "Only PNG, JPG, WEBP, or GIF images are allowed.";
      onUploadError?.(msg);
      flash.error(msg);
      return;
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      const msg = "Image must be 2 MB or smaller.";
      onUploadError?.(msg);
      flash.error(msg);
      return;
    }

    setUploading(true);
    setImgError(false);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (businessId) {
        fd.append("businessId", businessId);
      }
      const res = await fetch(uploadEndpoint, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data?.imageUrl) {
        throw new Error(json?.error?.message || "Failed to upload image.");
      }
      onChange?.(json.data.imageUrl);
      flash.success("Image uploaded.");
    } catch (err) {
      const msg = err.message || "Unable to upload image.";
      onUploadError?.(msg);
      flash.error(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className={labelClassName}>{label}</span>
        <label
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink transition ${
            disabled || uploading
              ? "cursor-not-allowed opacity-60"
              : "cursor-pointer hover:bg-surface-muted"
          }`}
        >
          <Upload className="size-3" aria-hidden="true" />
          <span>{uploading ? "Uploading..." : "Upload Image"}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            disabled={disabled || uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      <div className="relative">
        <input
          type="text"
          maxLength={maxLength}
          disabled={disabled || uploading}
          aria-invalid={invalid || undefined}
          value={value}
          onChange={(e) => {
            setImgError(false);
            onChange?.(e.target.value);
          }}
          placeholder={placeholder}
          className={`${inputClassName} ${value ? "pr-8" : ""}`}
        />
        {value && !disabled && !uploading ? (
          <button
            type="button"
            onClick={() => {
              setImgError(false);
              onChange?.("");
            }}
            aria-label="Clear image"
            title="Clear image"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {showPreview && isPreviewableUrl(value) && !imgError ? (
        <div className="mt-2 flex items-center gap-2.5">
          <img
            src={value}
            alt={previewAlt}
            onError={() => setImgError(true)}
            className="h-14 w-14 rounded-lg border border-border bg-surface object-cover"
          />
          <span className="truncate text-[11px] text-ink-muted">Preview</span>
        </div>
      ) : null}
    </div>
  );
}
