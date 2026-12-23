"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/**
 * Renders a standards-compliant, scannable ISO/IEC 18004 QR code
 * for the pickup payload format: VV-PICKUP:<reservationCode>:<otp>.
 */
export function PickupQrCode({ value, label = "Store pickup QR code", className = "h-28 w-28" }) {
  const [dataUrl, setDataUrl] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const payload = String(value || "").trim();
    if (!payload) {
      setDataUrl("");
      setError(true);
      return;
    }

    setError(false);
    QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) {
          setDataUrl("");
          setError(true);
        }
      });

    return () => {
      active = false;
    };
  }, [value]);

  if (error) {
    return (
      <div
        className={`${className} shrink-0 grid place-items-center rounded-lg border border-black/15 bg-white p-2 text-center text-[10px] font-medium text-slate-600`}
        role="img"
        aria-label={label}
      >
        QR unavailable — use ID &amp; OTP
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        className={`${className} shrink-0 animate-pulse rounded-lg border border-black/15 bg-slate-100`}
        aria-label="Generating QR code"
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt={label}
      className={`${className} shrink-0 rounded-lg border border-black/15 bg-white p-1 object-contain`}
    />
  );
}
