"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialToken =
    searchParams.get("oobCode") || searchParams.get("token") || "";

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useSyncedFlash(errorMessage, "");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");

    if (newPassword !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        setErrorMessage(
          result?.error?.message || "Unable to reset password."
        );
        return;
      }

      router.push("/login?reset=success");
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong password with at least 8 characters, letters, and numbers."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {!initialToken ? (
          <div>
            <label
              htmlFor="reset-token"
              className="block text-xs font-bold tracking-wide text-ink uppercase"
            >
              Reset Token
            </label>
            <input
              id="reset-token"
              name="token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your reset token"
              className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-xs text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-2 focus:outline-offset-0 focus:outline-brand-600/25"
            />
          </div>
        ) : null}

        <div>
          <label
            htmlFor="new-password"
            className="block text-xs font-bold tracking-wide text-ink uppercase"
          >
            New Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="new-password"
              name="newPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 chars with letters & numbers"
              className="w-full rounded-xl border border-border-strong bg-surface py-2.5 pr-16 pl-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-2 focus:outline-offset-0 focus:outline-brand-600/25"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-ink-muted hover:bg-surface-subtle hover:text-ink"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="confirm-password"
            className="block text-xs font-bold tracking-wide text-ink uppercase"
          >
            Confirm New Password
          </label>
          <input
            id="confirm-password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your new password"
            className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-2 focus:outline-offset-0 focus:outline-brand-600/25"
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className={`w-full ${submitting ? "opacity-75 pointer-events-none" : ""}`}
        >
          {submitting ? "Updating..." : "Update Password"}
        </Button>

        <p className="pt-2 text-center text-xs text-ink-muted">
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface-muted" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
