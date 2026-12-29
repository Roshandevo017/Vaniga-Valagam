"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { createHidScanController } from "@/lib/pos/hidScanner";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Keyboard,
  Loader2,
  ScanLine,
  X,
} from "lucide-react";

// Camera decoder is loaded lazily ONLY if the cashier explicitly requests optional camera fallback.
const QrScannerEngine = dynamic(
  () => import("@/components/product/QrScannerEngine").then((m) => m.QrScannerEngine),
  { ssr: false, loading: () => null }
);

/**
 * Physical HID Scanner-First POS Product QR Modal.
 *
 * - Hidden completely until the cashier explicitly clicks "Scan QR".
 * - Mounts native <dialog> via ModalDialog only while `open` is true.
 * - Supports USB HID, Wireless USB Receiver HID, and Bluetooth HID scanners.
 * - Zero camera APIs, zero camera permissions, zero external drivers required.
 * - Handles Enter/Tab suffix termination AND no-Enter fast-burst idle fallback.
 * - Strictly scoped to Product QR (/api/v1/pos/qr/resolve).
 */
export function PosQrScannerModal({
  open,
  onClose,
  branchId,
  branchName = "",
  onProductResolved,
}) {
  const [scanValue, setScanValue] = useState("");
  const [resolving, setResolving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState(""); // "success" | "error"
  const [showOptionalCamera, setShowOptionalCamera] = useState(false);
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [lastScannedRef, setLastScannedRef] = useState("");

  const inputRef = useRef(null);
  const latestValueRef = useRef("");
  const resolvingRef = useRef(false);
  const controllerRef = useRef(null);
  const idleTimerRef = useRef(null);
  const lastKeyTsRef = useRef(0);
  const fastBurstCountRef = useRef(0);

  if (!controllerRef.current) {
    controllerRef.current = createHidScanController({
      minLength: 6,
      maxKeyIntervalMs: 100,
      idleFallbackMs: 180,
      duplicateCooldownMs: 1500,
    });
  }

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const focusScannerInput = useCallback(() => {
    if (typeof window === "undefined") return;
    requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
  }, []);

  const resolveQrValue = useCallback(
    async (rawValue, source = "hid") => {
      const cleaned = String(rawValue || "").trim();
      if (!cleaned || resolvingRef.current) return;

      if (!branchId) {
        setStatusType("error");
        setStatusMessage("Select an active branch before scanning.");
        return;
      }

      const check = controllerRef.current.submitValue(cleaned, source);
      if (!check.emitted) {
        if (check.reason === "duplicate") return;
        if (check.reason === "length") {
          setStatusType("error");
          setStatusMessage("Invalid QR code length. Please scan again.");
        }
        return;
      }

      resolvingRef.current = true;
      setResolving(true);
      setStatusMessage("");
      setStatusType("");
      setLastScannedRef(check.value);

      try {
        const res = await fetch("/api/v1/pos/qr/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ qrRef: check.value, branchId }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          setStatusType("error");
          setStatusMessage(
            json?.error?.message || "Invalid or unavailable product QR code."
          );
          latestValueRef.current = "";
          setScanValue("");
          return;
        }

        const { product, stock } = json.data;
        if (!stock?.inStock) {
          setStatusType("error");
          setStatusMessage(
            `${product.name} is out of stock in ${json.data.branch?.name || "selected branch"}.`
          );
          latestValueRef.current = "";
          setScanValue("");
          return;
        }

        const added = onProductResolved?.(product, stock);
        if (added === false) {
          setStatusType("error");
          setStatusMessage(
            `Cannot add more units of ${product.name} — stock limit reached.`
          );
          latestValueRef.current = "";
          setScanValue("");
          return;
        }

        setStatusType("success");
        setStatusMessage(
          `Added ${product.name} · ₹${Number(product.sellingPrice || 0).toFixed(2)} (${stock.available} available)`
        );
        latestValueRef.current = "";
        setScanValue("");
      } catch {
        setStatusType("error");
        setStatusMessage("Network error while verifying scanned QR code.");
      } finally {
        setResolving(false);
        resolvingRef.current = false;
        if (!showOptionalCamera && !showManualFallback) {
          focusScannerInput();
        }
      }
    },
    [branchId, focusScannerInput, onProductResolved, showManualFallback, showOptionalCamera]
  );

  useEffect(() => {
    if (open) {
      setShowOptionalCamera(false);
      setShowManualFallback(false);
      latestValueRef.current = "";
      setScanValue("");
      setStatusMessage("");
      setStatusType("");
      setLastScannedRef("");
      lastKeyTsRef.current = 0;
      fastBurstCountRef.current = 0;
      controllerRef.current?.resetBuffer();
      focusScannerInput();
    } else {
      clearIdleTimer();
      controllerRef.current?.resetBuffer();
    }
    return () => {
      clearIdleTimer();
    };
  }, [clearIdleTimer, focusScannerInput, open]);

  useEffect(() => {
    const controller = controllerRef.current;
    return () => {
      clearIdleTimer();
      controller?.destroy();
    };
  }, [clearIdleTimer]);

  // Never mount ModalDialog when closed — native <dialog>.showModal() opens on mount!
  if (!open) return null;

  function handleModalSurfaceClick(e) {
    if (showOptionalCamera || showManualFallback) return;
    const tag = e.target?.tagName?.toLowerCase();
    if (tag === "button" || tag === "a" || tag === "input") return;
    focusScannerInput();
  }

  function handleHidKeyDown(e) {
    if (e.key === "Enter" || e.key === "Tab") {
      // Read live DOM input value synchronously to avoid stale React state on fast HID bursts
      const liveValue = String(
        e.currentTarget?.value ?? inputRef.current?.value ?? latestValueRef.current ?? ""
      ).trim();
      if (liveValue) {
        e.preventDefault();
        clearIdleTimer();
        fastBurstCountRef.current = 0;
        lastKeyTsRef.current = 0;
        latestValueRef.current = liveValue;
        resolveQrValue(liveValue, "hid_suffix");
      }
      return;
    }

    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      const gap = lastKeyTsRef.current > 0 ? now - lastKeyTsRef.current : 0;
      if (lastKeyTsRef.current > 0 && gap <= 100) {
        fastBurstCountRef.current += 1;
      } else if (gap > 100) {
        fastBurstCountRef.current = 0;
      }
      lastKeyTsRef.current = now;
    }
  }

  function handleHidChange(e) {
    const nextVal = String(e.target.value ?? "");
    latestValueRef.current = nextVal;
    setScanValue(nextVal);
    clearIdleTimer();

    // No-Enter suffix fallback: reads latestValueRef so it never submits a stale/partial payload
    if (nextVal.trim().length >= 6 && fastBurstCountRef.current >= 3) {
      idleTimerRef.current = setTimeout(() => {
        const latest = String(inputRef.current?.value ?? latestValueRef.current ?? "").trim();
        fastBurstCountRef.current = 0;
        lastKeyTsRef.current = 0;
        if (latest.length >= 6) {
          resolveQrValue(latest, "hid_idle_fallback");
        }
      }, 180);
    }
  }

  function handleHidPaste(e) {
    const pasted = e.clipboardData?.getData("text") || "";
    const trimmed = pasted.trim();
    if (trimmed.length >= 6) {
      e.preventDefault();
      clearIdleTimer();
      latestValueRef.current = trimmed;
      setScanValue(trimmed);
      resolveQrValue(trimmed, "hid_paste");
    }
  }

  function handleManualSubmit(e) {
    e.preventDefault();
    const liveValue = String(inputRef.current?.value ?? latestValueRef.current ?? scanValue ?? "").trim();
    if (!liveValue) return;
    clearIdleTimer();
    resolveQrValue(liveValue, "manual");
  }

  return (
    <ModalDialog
      label="Ready for Physical Scanner"
      onDismiss={onClose}
      initialFocusRef={inputRef}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200/90 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-[2px] open:animate-in open:fade-in open:zoom-in-95"
    >
      <div className="flex flex-col" onClick={handleModalSurfaceClick}>
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm ring-4 ring-teal-50">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight text-slate-900 truncate">
                {showOptionalCamera ? "Camera QR Scanner" : "Ready for Physical Scanner"}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {branchName ? `Active branch: ${branchName}` : "Product QR billing"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {!showOptionalCamera && (
            <>
              <p className="text-xs leading-relaxed text-slate-600">
                Scan any product QR label using your <span className="font-semibold text-slate-800">USB</span>,{" "}
                <span className="font-semibold text-slate-800">wireless</span>, or{" "}
                <span className="font-semibold text-slate-800">Bluetooth HID</span> scanner.
                Works instantly without camera permissions.
              </p>

              <form onSubmit={handleManualSubmit} className="space-y-3">
                <div className="relative">
                  <input
                    ref={inputRef}
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    value={scanValue}
                    onKeyDown={handleHidKeyDown}
                    onChange={handleHidChange}
                    onPaste={handleHidPaste}
                    placeholder="Waiting for scanner input…"
                    aria-label="Physical QR scanner input"
                    className="w-full rounded-xl border-2 border-teal-500/80 bg-slate-50/60 px-4 py-3 pr-10 text-sm font-mono text-slate-900 placeholder:text-slate-400 shadow-inner transition focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-500/15"
                  />
                  {resolving ? (
                    <Loader2 className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-teal-600" />
                  ) : (
                    <span
                      className="pointer-events-none absolute right-3.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-emerald-500 animate-pulse"
                      title="Ready to receive scan"
                    />
                  )}
                </div>

                {showManualFallback && (
                  <button
                    type="submit"
                    disabled={resolving || !scanValue.trim()}
                    className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-50"
                  >
                    {resolving ? "Verifying…" : "Verify & Add to Cart"}
                  </button>
                )}
              </form>

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="truncate">
                  {resolving
                    ? "Verifying price, GST & stock…"
                    : lastScannedRef
                      ? `Last: ${lastScannedRef.slice(0, 26)}`
                      : "Enter / Tab suffix & fast-burst auto-submit"}
                </span>
                <button
                  type="button"
                  onClick={focusScannerInput}
                  className="shrink-0 font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                >
                  Refocus
                </button>
              </div>
            </>
          )}

          {showOptionalCamera && (
            <div className="space-y-3">
              <QrScannerEngine
                active={open && showOptionalCamera}
                allowUpload
                debounceMs={1600}
                onScan={(val) => resolveQrValue(val, "camera")}
                onUploadError={(msg) => {
                  setStatusType("error");
                  setStatusMessage(msg);
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setShowOptionalCamera(false);
                  focusScannerInput();
                }}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                ← Back to Physical Scanner
              </button>
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed ${
                statusType === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {statusType === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <span>{statusMessage}</span>
            </div>
          )}
        </div>

        {/* Footer with unobtrusive secondary fallbacks */}
        {!showOptionalCamera && (
          <div className="flex items-center justify-between gap-3 rounded-b-2xl border-t border-slate-100 bg-slate-50/80 px-6 py-3 text-xs">
            <button
              type="button"
              onClick={() => {
                setShowManualFallback((v) => !v);
                focusScannerInput();
              }}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition hover:text-slate-900"
            >
              <Keyboard className="h-3.5 w-3.5" />
              {showManualFallback ? "Hide manual button" : "Manual entry"}
            </button>
            <button
              type="button"
              onClick={() => setShowOptionalCamera(true)}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition hover:text-teal-700"
            >
              <Camera className="h-3.5 w-3.5" />
              Use camera instead
            </button>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
