"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Clock,
  Keyboard,
  Loader2,
  MapPin,
  QrCode,
  ShieldCheck,
  Store,
  X,
  AlertCircle,
} from "lucide-react";

const QR_PAYLOAD_REGEX = /^VV-PICKUP:([A-Z0-9-]+):(\d{6})$/i;

function parseQrOrCode(rawInput, fallbackOtp = "") {
  const raw = String(rawInput || "").trim();
  const match = raw.match(QR_PAYLOAD_REGEX);
  if (match) {
    return {
      isCompleteQr: true,
      codeOrQr: raw,
      otp: match[2],
    };
  }
  return {
    isCompleteQr: false,
    codeOrQr: raw,
    otp: String(fallbackOtp || "").trim(),
  };
}

export function PosReservationVerifyModal({ open, onClose, onSaleCompleted }) {
  const [mode, setMode] = useState("SCAN"); // "SCAN" | "MANUAL"
  const [scanInput, setScanInput] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [manualOtp, setManualOtp] = useState("");

  const [cameraSupported, setCameraSupported] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastAutoVerifyRef = useRef("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(null);
  const [verifiedOtp, setVerifiedOtp] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [completedSale, setCompletedSale] = useState(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setCameraSupported(
        Boolean(
          "BarcodeDetector" in window &&
            navigator.mediaDevices &&
            typeof navigator.mediaDevices.getUserMedia === "function"
        )
      );
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      setError("");
      setCameraError("");
      setVerified(null);
      setVerifiedOtp("");
      setCompletedSale(null);
      setScanInput("");
      setManualCode("");
      setManualOtp("");
      lastAutoVerifyRef.current = "";
    }
  }, [open, stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const verifyPayload = useCallback(
    async (rawCodeOrQr, rawOtp = "") => {
      const parsed = parseQrOrCode(rawCodeOrQr, rawOtp);
      if (!parsed.codeOrQr) {
        setError("Enter a Reservation ID or scan a reservation QR code.");
        return;
      }
      if (!parsed.otp) {
        setError("Enter the 6-digit Pickup OTP or scan the complete QR code.");
        return;
      }

      stopCamera();
      setBusy(true);
      setError("");
      setVerified(null);
      setCompletedSale(null);

      try {
        const res = await fetch("/api/v1/pickup/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "VERIFY_OTP",
            codeOrQr: parsed.codeOrQr,
            otp: parsed.otp,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.error?.message || "Unable to verify reservation.");
        }
        setVerified(json.data.reservation);
        setVerifiedOtp(parsed.otp);
      } catch (err) {
        setError(err.message || "Reservation verification failed.");
      } finally {
        setBusy(false);
      }
    },
    [stopCamera]
  );

  // Auto-process complete QR payload from USB/Bluetooth keyboard-wedge scanner or paste
  useEffect(() => {
    if (!open || mode !== "SCAN" || verified || completedSale || busy) return;
    const trimmed = scanInput.trim();
    if (QR_PAYLOAD_REGEX.test(trimmed) && lastAutoVerifyRef.current !== trimmed) {
      lastAutoVerifyRef.current = trimmed;
      verifyPayload(trimmed);
    }
  }, [scanInput, mode, open, verified, completedSale, busy, verifyPayload]);

  const startCamera = useCallback(async () => {
    setCameraError("");
    setError("");
    if (!cameraSupported) {
      setCameraError(
        "Camera QR scanning is not supported by this browser. Use a handheld scanner, paste the QR code, or switch to Manual ID + OTP."
      );
      return;
    }

    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const scanFrame = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          if (videoRef.current.readyState >= 2) {
            const codes = await detector.detect(videoRef.current);
            const rawValue = codes?.[0]?.rawValue?.trim();
            if (rawValue) {
              setScanInput(rawValue);
              if (QR_PAYLOAD_REGEX.test(rawValue)) {
                lastAutoVerifyRef.current = rawValue;
                await verifyPayload(rawValue);
                return;
              }
              stopCamera();
              setError("Scanned QR code is not a valid Vaniga Valagam pickup pass.");
              return;
            }
          }
        } catch {
          // ignore transient frame decode errors
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      stopCamera();
      const denied = err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
      setCameraError(
        denied
          ? "Camera permission denied. Allow camera access in your browser or use a handheld scanner / manual ID + OTP."
          : "Unable to access camera. Use a handheld scanner, paste the QR payload, or enter ID + OTP manually."
      );
    }
  }, [cameraSupported, stopCamera, verifyPayload]);

  async function completeSale() {
    if (!verified?.id || !verifiedOtp) {
      setError("Verify the reservation with a valid OTP before completing the sale.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/pickup/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CONVERT_TO_SALE",
          reservationId: verified.id,
          otp: verifiedOtp,
          paymentMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Unable to complete reservation sale.");
      }
      setCompletedSale(json.data);
      onSaleCompleted?.(json.data);
    } catch (err) {
      setError(err.message || "Sale conversion failed.");
    } finally {
      setBusy(false);
    }
  }

  function resetToVerifyAnother() {
    setVerified(null);
    setVerifiedOtp("");
    setCompletedSale(null);
    setError("");
    setScanInput("");
    setManualCode("");
    setManualOtp("");
    lastAutoVerifyRef.current = "";
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-verify-resv-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCamera();
          onClose?.();
        }
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-5 shadow-2xl space-y-4 text-xs text-ink">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="pos-verify-resv-title"
              className="flex items-center gap-2 font-display text-base font-bold text-ink"
            >
              <QrCode className="size-4 text-brand-600" aria-hidden="true" />
              Verify Store Reservation
            </h2>
            <p className="mt-0.5 text-ink-muted">
              Scan customer pickup QR, paste payload, or verify Reservation ID &amp; 6-digit OTP.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close reservation verification"
            onClick={() => {
              stopCamera();
              onClose?.();
            }}
            className="rounded-lg border border-border p-1.5 hover:bg-surface-subtle"
          >
            <X className="size-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-50 p-3 text-danger"
          >
            <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {completedSale ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-50 p-3 font-semibold text-success">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>
                Reservation {completedSale.reservation?.reservationCode} converted to POS sale
                {completedSale.reservation?.completedSaleNumber
                  ? ` #${completedSale.reservation.completedSaleNumber}`
                  : ""}
                .
              </span>
            </div>
            <p className="text-ink-muted">
              Reserved stock has been converted into a completed sale invoice. Inventory was deducted once via POS billing.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={resetToVerifyAnother}
                className="flex-1 rounded-xl border border-border bg-surface px-4 py-2 font-semibold hover:bg-surface-subtle"
              >
                Verify Another
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onClose?.();
                }}
                className="flex-1 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
              >
                Done
              </button>
            </div>
          </div>
        ) : verified ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-50 p-3 font-semibold text-success">
              <ShieldCheck className="size-4 shrink-0" />
              <span>Reservation verified. Review details and confirm payment to complete sale.</span>
            </div>

            <div className="rounded-xl border border-border bg-surface-subtle/50 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-sm font-bold text-ink">
                  {verified.reservationCode}
                </span>
                <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-semibold">
                  {verified.status}
                </span>
              </div>
              <div className="grid gap-1 text-ink-muted">
                <div>
                  Customer: <strong className="text-ink">{verified.customerName}</strong>
                </div>
                <div className="flex items-center gap-1">
                  <Store className="size-3.5 shrink-0" />
                  <span>
                    Branch: <strong className="text-ink">{verified.branchName}</strong>
                  </span>
                </div>
                {verified.branchAddress && (
                  <div className="flex items-start gap-1">
                    <MapPin className="size-3.5 shrink-0 mt-0.5" />
                    <span>{verified.branchAddress}</span>
                  </div>
                )}
                {verified.expiresAt && (
                  <div className="flex items-center gap-1">
                    <Clock className="size-3.5 shrink-0" />
                    <span>
                      Expires:{" "}
                      <strong className="text-ink">
                        {new Date(verified.expiresAt).toLocaleString("en-IN")}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              <div className="border-t border-border pt-2 space-y-1">
                {(verified.items || []).map((item, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <span>
                      {item.productName} × {item.quantity}
                    </span>
                    <span className="font-semibold tabular-nums">
                      ₹{(Number(item.unitPrice || 0) * Number(item.quantity || 0)).toFixed(2)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-border/60 pt-1.5 font-bold text-ink">
                  <span>Estimated Total</span>
                  <span className="tabular-nums">
                    ₹{Number(verified.totalEstimatedAmount || 0).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <label className="block font-semibold text-ink">
              Payment Method
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2 font-normal"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CREDIT">Khata / Pay Later</option>
              </select>
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={resetToVerifyAnother}
                className="flex-1 rounded-xl border border-border bg-surface px-4 py-2 font-semibold hover:bg-surface-subtle"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={completeSale}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Completing...
                  </>
                ) : (
                  "Confirm & Complete Sale"
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="inline-flex w-full rounded-xl border border-border bg-surface-subtle p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("SCAN");
                  setError("");
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition ${
                  mode === "SCAN" ? "bg-surface text-ink shadow-xs" : "text-ink-muted"
                }`}
              >
                <QrCode className="size-3.5" /> Scan / Paste QR
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode("MANUAL");
                  setError("");
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition ${
                  mode === "MANUAL" ? "bg-surface text-ink shadow-xs" : "text-ink-muted"
                }`}
              >
                <Keyboard className="size-3.5" /> Manual ID + OTP
              </button>
            </div>

            {mode === "SCAN" ? (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    verifyPayload(scanInput);
                  }}
                  className="space-y-2"
                >
                  <label className="block font-semibold text-ink">
                    Handheld Scanner / Paste QR Payload
                    <input
                      autoFocus
                      value={scanInput}
                      onChange={(e) => setScanInput(e.target.value)}
                      placeholder="VV-PICKUP:RES-YYYYMMDD-XXXX:123456"
                      className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2 font-mono font-normal"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy || !scanInput.trim()}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      "Verify Scanned Payload"
                    )}
                  </button>
                </form>

                <div className="border-t border-border pt-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">Camera QR Scanner</span>
                    {cameraActive ? (
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="rounded-lg border border-border px-3 py-1.5 font-semibold hover:bg-surface-subtle"
                      >
                        Stop Camera
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!cameraSupported || busy}
                        onClick={startCamera}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 font-semibold hover:bg-surface-subtle disabled:opacity-50"
                      >
                        <Camera className="size-3.5" /> Start Camera
                      </button>
                    )}
                  </div>

                  {!cameraSupported && (
                    <p className="text-[11px] text-ink-muted">
                      Native camera QR detection (<code>BarcodeDetector</code>) is not supported in this browser. Use a USB/Bluetooth 2D scanner, paste the QR code, or switch to Manual ID + OTP.
                    </p>
                  )}

                  {cameraError && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                      {cameraError}
                    </p>
                  )}

                  <div
                    className={
                      cameraActive
                        ? "overflow-hidden rounded-xl border border-border bg-black"
                        : "hidden"
                    }
                  >
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className="h-56 w-full object-cover"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyPayload(manualCode, manualOtp);
                }}
                className="space-y-3"
              >
                <label className="block font-semibold text-ink">
                  Reservation ID
                  <input
                    required
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="RES-20261222-ABCD"
                    className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2 font-mono font-normal"
                  />
                </label>
                <label className="block font-semibold text-ink">
                  6-Digit Pickup OTP
                  <input
                    required
                    inputMode="numeric"
                    maxLength={6}
                    value={manualOtp}
                    onChange={(e) => setManualOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    className="mt-1 w-full rounded-xl border border-border bg-porcelain px-3 py-2 font-mono font-normal"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy || !manualCode.trim() || manualOtp.length !== 6}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {busy ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Verify Reservation"
                  )}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
