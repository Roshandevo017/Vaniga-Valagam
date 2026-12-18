"use client";

import { MailCheck, RefreshCw, Send, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function GoogleSignInButton({
  onClick,
  loading = false,
  disabled = false,
  label = "Continue with Google",
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading || disabled}
      className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-control border border-border-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink shadow-xs transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-[18px] shrink-0"
      >
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.87-3c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.09A11.99 11.99 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.62H1.27A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.09Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.27 6.62l4 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
        />
      </svg>
      <span>{loading ? "Connecting with Google..." : label}</span>
    </button>
  );
}

export function EmailVerificationPendingPanel({
  email,
  title = "Verify your email address",
  subtitle = "We sent a Firebase verification link to your inbox. Open the link, then refresh your verification status below.",
  busy = false,
  statusMessage = "",
  errorMessage = "",
  onResend,
  onRefresh,
  onBack,
  backLabel = "Back to Sign In",
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-brand-200/80 bg-brand-50/70 p-4 text-left">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-card">
            <MailCheck className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">{title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{subtitle}</p>
            {email ? (
              <p className="mt-2 inline-flex max-w-full items-center truncate rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-xs font-semibold text-ink">
                {email}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger"
        >
          {errorMessage}
        </p>
      ) : null}

      {statusMessage ? (
        <p
          role="status"
          className="rounded-xl border border-success-300/60 bg-success-50 px-3.5 py-2.5 text-xs font-medium text-success-700"
        >
          {statusMessage}
        </p>
      ) : null}

      <div className="flex flex-col gap-2.5">
        <Button
          type="button"
          variant="primary"
          size="lg"
          loading={busy}
          disabled={busy}
          onClick={onRefresh}
          className="w-full gap-2"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Refresh Verification Status
        </Button>

        <Button
          type="button"
          variant="outline"
          size="md"
          disabled={busy}
          onClick={onResend}
          className="w-full gap-2"
        >
          <Send className="size-3.5" aria-hidden="true" />
          Resend Verification Email
        </Button>

        {onBack ? (
          <button
            type="button"
            disabled={busy}
            onClick={onBack}
            className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-muted transition hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {backLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
