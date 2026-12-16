"use client";

import { Inbox, AlertTriangle } from "lucide-react";

export function EmptyState({
  icon: Icon = Inbox,
  title = "No records found",
  description = "Try adjusting your filters or create a new record to get started.",
  action,
  className = "",
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-card border border-dashed border-border-strong bg-porcelain px-6 py-12 text-center ${className}`}
    >
      <div className="relative grid size-14 place-items-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 56 56"
          className="absolute inset-0 size-14 text-sage-muted/50"
          fill="none"
        >
          <rect
            x="2"
            y="2"
            width="52"
            height="52"
            rx="16"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />
        </svg>
        <div className="grid size-10 place-items-center rounded-xl bg-brand-50 text-primary">
          <Icon className="size-5" aria-hidden="true" />
        </div>
      </div>
      <h3 className="font-display mt-4 text-sm font-bold text-ink">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-ink-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message = "Something went wrong while fetching this view.",
  onRetry,
  retryLabel = "Retry",
  className = "",
}) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-card border border-danger-200 bg-danger-50/70 px-6 py-10 text-center ${className}`}
    >
      <div className="grid size-11 place-items-center rounded-xl bg-danger text-white shadow-xs">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </div>
      <h3 className="font-display mt-3 text-sm font-bold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-ink-muted">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 min-h-10 rounded-control bg-primary px-4 py-2 text-xs font-semibold text-on-primary shadow-card transition hover:bg-primary-hover active:scale-[0.97]"
        >
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
