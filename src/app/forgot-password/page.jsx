"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successData, setSuccessData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  useSyncedFlash(errorMessage, successData ? "Password reset instructions generated." : "");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        setErrorMessage(
          result?.error?.message || "Unable to process password reset request."
        );
        return;
      }

      setSuccessData(result.data);
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your registered email or phone number to request a reset link."
    >
      {successData ? (
        <div className="space-y-4">

          {successData.devPreviewResetToken ? (
            <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs">
              <p className="font-bold text-brand-900">
                Development Mode Reset Link:
              </p>
              <Link
                href={`/reset-password?token=${encodeURIComponent(
                  successData.devPreviewResetToken
                )}`}
                className="mt-1.5 inline-block font-semibold text-brand-700 underline"
              >
                Continue to Reset Password &rarr;
              </Link>
            </div>
          ) : null}

          <div className="pt-2 text-center">
            <Link
              href="/login"
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              Return to Sign In
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="forgot-identifier"
              className="block text-xs font-bold tracking-wide text-ink uppercase"
            >
              Email or Phone Number
            </label>
            <input
              id="forgot-identifier"
              name="identifier"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="name@company.example or +919000000000"
              className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-2 focus:outline-offset-0 focus:outline-brand-600/25"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className={`w-full ${submitting ? "opacity-75 pointer-events-none" : ""}`}
          >
            {submitting ? "Sending..." : "Send Reset Instructions"}
          </Button>

          <p className="pt-2 text-center text-xs text-ink-muted">
            Remembered your password?{" "}
            <Link href="/login" className="font-semibold text-brand-700 hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
