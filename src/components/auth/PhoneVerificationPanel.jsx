"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ShieldCheck, Phone, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PhoneInput } from "@/components/common/PhoneInput";
import {
  PHONE_OTP_RESEND_COOLDOWN_SECONDS,
  confirmPhoneOtp,
  createPhoneRecaptchaVerifier,
  mapPhoneAuthError,
  sendPhoneLinkOtp,
  sendPhoneLoginOtp,
} from "@/lib/firebase/phoneAuth";

/**
 * Reusable Firebase Phone Authentication OTP panel.
 * Supports:
 * - mode="link": links phone credential to currently signed-in Firebase user (prevents duplicate UIDs)
 * - mode="login": signs in customer via phone OTP
 */
export function PhoneVerificationPanel({
  auth,
  mode = "link",
  initialPhone = "",
  title = "Verify your mobile number",
  subtitle = "We will send a 6-digit verification code via Firebase Phone Authentication.",
  onVerified,
}) {
  const containerId = `vv-recaptcha-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const verifierRef = useRef(null);

  const [phone, setPhone] = useState(initialPhone);
  const [otp, setOtp] = useState("");
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    return () => {
      if (verifierRef.current) {
        try {
          verifierRef.current.clear();
        } catch {
          // ignore cleanup errors
        }
        verifierRef.current = null;
      }
    };
  }, []);

  function getVerifier() {
    if (!verifierRef.current) {
      verifierRef.current = createPhoneRecaptchaVerifier(auth, containerId, {
        onExpired: () => setError("Security check expired. Please request the code again."),
      });
    }
    return verifierRef.current;
  }

  async function handleSendOtp() {
    setError("");
    setStatus("");
    if (cooldown > 0) return;
    setBusy(true);
    try {
      const verifier = getVerifier();
      const res =
        mode === "link"
          ? await sendPhoneLinkOtp(auth, phone, verifier)
          : await sendPhoneLoginOtp(auth, phone, verifier);
      setConfirmationResult(res.confirmationResult);
      setCooldown(PHONE_OTP_RESEND_COOLDOWN_SECONDS);
      setStatus(`Verification code sent to ${res.phone}.`);
    } catch (err) {
      setError(mapPhoneAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmOtp(e) {
    e.preventDefault();
    setError("");
    setStatus("");
    if (!confirmationResult) {
      setError("Please request a verification code first.");
      return;
    }
    setBusy(true);
    try {
      const result = await confirmPhoneOtp(confirmationResult, otp);
      setOtp("");
      setConfirmationResult(null);
      setStatus("Phone number verified.");
      if (typeof onVerified === "function") {
        await onVerified(result);
      }
    } catch (err) {
      setError(mapPhoneAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div id={containerId} />

      <div className="rounded-2xl border border-brand-200/80 bg-brand-50/70 p-4 text-left">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-card">
            <Phone className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">{title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{subtitle}</p>
          </div>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}

      {status ? (
        <p role="status" className="rounded-xl border border-success-300/60 bg-success-50 px-3.5 py-2.5 text-xs font-medium text-success-700">
          {status}
        </p>
      ) : null}

      <div className="space-y-3">
        <PhoneInput
          value={phone}
          onChange={setPhone}
          disabled={busy || Boolean(confirmationResult)}
        />

        {!confirmationResult ? (
          <Button
            type="button"
            variant="primary"
            size="lg"
            loading={busy}
            disabled={busy || !phone || cooldown > 0}
            onClick={handleSendOtp}
            className="w-full gap-2"
          >
            <ShieldCheck className="size-4" aria-hidden="true" />
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Send Verification Code"}
          </Button>
        ) : (
          <form onSubmit={handleConfirmOtp} className="space-y-3">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="Enter 6-digit OTP"
              className="w-full rounded-control border border-border-strong bg-surface px-3.5 py-2.5 text-center font-mono text-base tracking-[0.35em] text-ink outline-none focus:border-primary"
              required
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={busy}
              disabled={busy || otp.length !== 6}
              className="w-full gap-2"
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              Confirm Verification Code
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={busy || cooldown > 0}
              onClick={handleSendOtp}
              className="w-full gap-2"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend OTP"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
