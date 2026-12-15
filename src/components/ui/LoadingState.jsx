"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";

const SPINNER_SIZES = {
  xs: "h-3.5 w-3.5",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

/**
 * Accessible SVG spinner that respects prefers-reduced-motion.
 */
export function Spinner({ size = "sm", className = "", label }) {
  const sizeClass = SPINNER_SIZES[size] || SPINNER_SIZES.sm;
  return (
    <span
      role={label ? "status" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : "true"}
      className={`inline-flex items-center justify-center ${className}`}
    >
      <svg
        className={`${sizeClass} animate-spin motion-reduce:animate-none text-current`}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="3"
        />
        <path
          className="opacity-90"
          fill="currentColor"
          d="M4 12a8 8 0 0 1 8-8V1.5A10.5 10.5 0 0 0 1.5 12H4z"
        />
      </svg>
    </span>
  );
}

/**
 * Theme-aware skeleton block for light and dark modes.
 */
export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`vv-skeleton max-w-full rounded-control bg-surface-subtle ${className}`}
    />
  );
}

/**
 * Grid of card skeletons for dashboard KPIs and summary cards.
 */
export function CardSkeleton({
  count = 4,
  columnsClass = "grid gap-4 sm:grid-cols-2 lg:grid-cols-4",
  heightClass = "h-28",
  className = "",
}) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t("common.loading", "Loading...")}
      className={`${columnsClass} ${className}`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`min-w-0 rounded-card border border-border bg-surface p-5 shadow-card ${heightClass}`}
        >
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-7 w-28" />
          <Skeleton className="mt-3 h-3 w-36" />
        </div>
      ))}
    </div>
  );
}

/**
 * Table skeleton that prevents layout shift during initial table fetches.
 */
export function TableSkeleton({
  rows = 6,
  columns = 5,
  className = "",
}) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t("common.loading", "Loading...")}
      className={`overflow-hidden min-w-0 rounded-card border border-border bg-surface shadow-card ${className}`}
    >
      <div className="border-b border-border bg-surface-muted px-4 py-3">
        <div
          className="grid gap-3"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, idx) => (
            <Skeleton key={idx} className="h-3.5 w-3/4" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="grid items-center gap-3 px-4 py-3.5"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((_, cIdx) => (
              <Skeleton
                key={cIdx}
                className={`h-3.5 ${cIdx === 0 ? "w-4/5" : cIdx === columns - 1 ? "w-1/2" : "w-3/5"}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Non-blocking inline loading bar for section refreshes, filter updates, and pagination.
 */
export function InlineLoadingBar({ label, className = "" }) {
  const { t } = useTranslation();
  const text = label || t("common.refreshing", "Refreshing...");
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-ink-muted ${className}`}
    >
      <Spinner size="xs" />
      <span>{text}</span>
    </div>
  );
}

/**
 * Standardized page/route-level skeleton for Next.js loading.jsx boundaries
 * and initial page mounts.
 */
export function PageSkeleton({ variant = "dashboard" }) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t("common.loading", "Loading...")}
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-32 rounded-full" />
        </div>
      </div>

      {variant === "dashboard" ? (
        <>
          <CardSkeleton count={4} />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-64 min-w-0 rounded-card border border-border bg-surface p-5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="mt-4 h-44 w-full" />
            </div>
            <div className="h-64 min-w-0 rounded-card border border-border bg-surface p-5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="mt-4 h-44 w-full" />
            </div>
          </div>
        </>
      ) : null}

      {variant === "table" ? (
        <>
          <div className="min-w-0 rounded-card border border-border bg-surface p-4">
            <div className="grid gap-3 sm:grid-cols-4">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          </div>
          <TableSkeleton rows={6} columns={5} />
        </>
      ) : null}

      {variant === "detail" || variant === "form" ? (
        <div className="min-w-0 rounded-card border border-border bg-surface p-6 space-y-4">
          <Skeleton className="h-5 w-44" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <Skeleton className="h-24 w-full" />
        </div>
      ) : null}
    </div>
  );
}
