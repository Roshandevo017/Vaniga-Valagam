"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, CameraOff, Upload } from "lucide-react";

/**
 * Reusable camera + image upload QR decoder.
 * Uses native BarcodeDetector when available with jsQR fallback on canvas frames.
 * Includes scan debounce to prevent duplicate rapid-fire callbacks.
 */
export function QrScannerEngine({
  active = true,
  onScan,
  onError,
  onUploadError,
  allowUpload = true,
  debounceMs = 1500,
  compact = false,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const detectorRef = useRef(null);
  const lastScanRef = useRef({ value: "", ts: 0 });
  const fileInputRef = useRef(null);

  const [cameraState, setCameraState] = useState("idle"); // idle | starting | active | denied | unavailable
  const [cameraMessage, setCameraMessage] = useState("");
  const [decodingFile, setDecodingFile] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {
        // ignore
      }
    }
  }, []);

  const emitScan = useCallback(
    (rawValue) => {
      const value = String(rawValue || "").trim();
      if (!value) return;
      const now = Date.now();
      if (
        lastScanRef.current.value === value &&
        now - lastScanRef.current.ts < debounceMs
      ) {
        return;
      }
      lastScanRef.current = { value, ts: now };
      onScan?.(value);
    },
    [debounceMs, onScan]
  );

  const scanFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }

    const width = video.videoWidth;
    const height = video.videoHeight;
    if (width > 0 && height > 0) {
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, width, height);

        let decoded = null;
        if (detectorRef.current) {
          try {
            const barcodes = await detectorRef.current.detect(canvas);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              decoded = barcodes[0].rawValue;
            }
          } catch {
            // Fall through to jsQR
          }
        }

        if (!decoded) {
          const imageData = ctx.getImageData(0, 0, width, height);
          const code = jsQR(imageData.data, width, height, {
            inversionAttempts: "dontInvert",
          });
          if (code?.data) {
            decoded = code.data;
          }
        }

        if (decoded) {
          emitScan(decoded);
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }, [emitScan]);

  const startCamera = useCallback(async () => {
    stopCamera();
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraState("unavailable");
      setCameraMessage("Camera access is not supported on this device/browser.");
      return;
    }

    setCameraState("starting");
    setCameraMessage("");

    try {
      if (typeof window !== "undefined" && "BarcodeDetector" in window) {
        try {
          detectorRef.current = new window.BarcodeDetector({ formats: ["qr_code"] });
        } catch {
          detectorRef.current = null;
        }
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraState("active");
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      const name = err?.name || "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setCameraState("denied");
        setCameraMessage(
          "Camera permission was denied. Please allow camera access in your browser settings or use manual search / image upload."
        );
      } else {
        setCameraState("unavailable");
        setCameraMessage(
          "Unable to start camera. Check that no other app is using it, or use manual search / image upload."
        );
      }
      onError?.(err?.message || "Camera unavailable.");
    }
  }, [onError, scanFrame, stopCamera]);

  useEffect(() => {
    if (active) {
      startCamera();
    } else {
      stopCamera();
      setCameraState("idle");
    }
    return () => stopCamera();
  }, [active, startCamera, stopCamera]);

  function renderImageToCanvas(img, targetWidth, targetHeight, padding = 24) {
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth + padding * 2;
    canvas.height = targetHeight + padding * 2;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    // Fill solid white background + quiet-zone padding so transparent PNG/WEBP/SVG decode reliably
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = targetWidth < (img.naturalWidth || img.width);
    ctx.drawImage(img, padding, padding, targetWidth, targetHeight);
    return { canvas, ctx };
  }

  async function decodeCanvasWithFallbacks(img) {
    const natW = img.naturalWidth || img.width || 512;
    const natH = img.naturalHeight || img.height || 512;
    const maxDim = Math.max(natW, natH);

    // Multi-scale candidate dimensions: original (capped at 1600), downscaled, and upscaled for tiny crops
    const scales = [];
    if (maxDim > 1600) {
      const ratio = 1600 / maxDim;
      scales.push({ w: Math.round(natW * ratio), h: Math.round(natH * ratio) });
    } else {
      scales.push({ w: natW, h: natH });
    }
    if (maxDim > 1024) {
      const ratio = 1024 / maxDim;
      scales.push({ w: Math.round(natW * ratio), h: Math.round(natH * ratio) });
    }
    if (maxDim > 640) {
      const ratio = 640 / maxDim;
      scales.push({ w: Math.round(natW * ratio), h: Math.round(natH * ratio) });
    }
    if (maxDim < 280 && maxDim > 0) {
      const ratio = 512 / maxDim;
      scales.push({ w: Math.round(natW * ratio), h: Math.round(natH * ratio) });
    }

    let detector = detectorRef.current;
    if (!detector && typeof window !== "undefined" && "BarcodeDetector" in window) {
      try {
        detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        detectorRef.current = detector;
      } catch {
        detector = null;
      }
    }

    for (const { w, h } of scales) {
      const padding = Math.max(20, Math.round(Math.min(w, h) * 0.08));
      const rendered = renderImageToCanvas(img, w, h, padding);
      if (!rendered) continue;
      const { canvas, ctx } = rendered;

      // 1) Try native BarcodeDetector first when supported
      if (detector) {
        try {
          const barcodes = await detector.detect(canvas);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            return barcodes[0].rawValue;
          }
        } catch {
          // Fall through to jsQR
        }
      }

      // 2) Fallback to jsQR with inversionAttempts: "attemptBoth"
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = jsQR(imageData.data, canvas.width, canvas.height, {
        inversionAttempts: "attemptBoth",
      });
      if (result?.data) {
        return result.data;
      }
    }

    return null;
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/gif",
      "image/svg+xml",
    ];
    const nameLower = String(file.name || "").toLowerCase();
    const isAllowedExt = /\.(png|jpe?g|webp|gif|svg)$/.test(nameLower);
    if (file.type && !allowedTypes.includes(file.type) && !isAllowedExt) {
      const msg = "Unsupported file format. Please upload a PNG, JPG, JPEG, WebP, GIF, or SVG QR image.";
      setUploadMessage(msg);
      (onUploadError || onError)?.(msg);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setDecodingFile(true);
    setUploadMessage("");
    let objectUrl = null;
    try {
      objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.decoding = "sync";
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Could not load image file."));
        img.src = objectUrl;
      });

      const decoded = await decodeCanvasWithFallbacks(img);
      if (decoded) {
        setUploadMessage("");
        emitScan(decoded);
      } else {
        const msg =
          "No readable QR code found in this image. Ensure the QR is sharp, high-contrast, and not cropped.";
        setUploadMessage(msg);
        (onUploadError || onError)?.(msg);
      }
    } catch {
      const msg =
        "Unable to decode the uploaded image. Try a clear PNG, JPG, WebP, or SVG QR file.";
      setUploadMessage(msg);
      (onUploadError || onError)?.(msg);
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setDecodingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      <div
        className={`relative overflow-hidden rounded-2xl bg-slate-900 border border-slate-200 ${
          compact ? "h-52" : "h-64 sm:h-72"
        } flex items-center justify-center`}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          className={`w-full h-full object-cover ${cameraState === "active" ? "block" : "hidden"}`}
        />
        <canvas ref={canvasRef} className="hidden" />

        {cameraState === "active" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-44 h-44 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
          </div>
        )}

        {cameraState !== "active" && (
          <div className="px-6 text-center text-slate-200 space-y-2">
            {cameraState === "starting" ? (
              <>
                <Camera className="w-8 h-8 mx-auto text-emerald-400 animate-pulse" />
                <p className="text-sm font-medium">Starting camera…</p>
              </>
            ) : (
              <>
                <CameraOff className="w-8 h-8 mx-auto text-slate-400" />
                <p className="text-xs sm:text-sm text-slate-300 max-w-xs mx-auto">
                  {cameraMessage || "Camera scanner is inactive."}
                </p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Retry Camera
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {allowUpload && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.svg"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={decodingFile}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {decodingFile ? "Reading QR image…" : "Upload QR Image"}
            </button>
            <span className="text-[11px] text-slate-500">
              PNG, JPG, WEBP, SVG
            </span>
          </div>
          {uploadMessage && (
            <p className="text-[11px] font-medium text-rose-600">{uploadMessage}</p>
          )}
        </div>
      )}
    </div>
  );
}
