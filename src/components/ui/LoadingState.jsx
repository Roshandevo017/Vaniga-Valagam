"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { BrandLogo, BrandWordmark } from "@/components/ui/BrandLogo";

const SPINNER_SIZES = {
  xs: "h-3.5 w-3.5",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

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

export function BrandedLoader({ label = "Loading workspace..." }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex min-h-[45vh] flex-col items-center justify-center gap-4 px-4 py-12 text-center"
    >
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute -inset-3 rounded-2xl bg-brand-200/40 blur-xl animate-pulse motion-reduce:animate-none"
        />
        <BrandLogo size="lg" showText={false} />
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <BrandWordmark className="font-display text-sm font-bold tracking-[-0.02em] text-ink" />
        <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
          <Spinner size="sm" className="text-primary" />
          <span>{label}</span>
        </div>
      </div>
    </div>
  );
}

export function Skeleton({ className = "", style }) {
  return (
    <div
      aria-hidden="true"
      style={style}
      className={`vv-skeleton max-w-full rounded-control ${className}`}
    />
  );
}

export function CardSkeleton({
  count = 4,
  columnsClass = "grid gap-4 sm:grid-cols-2 lg:grid-cols-4",
  heightClass = "h-32",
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
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-8 rounded-lg" />
          </div>
          <Skeleton className="mt-4 h-7 w-32" />
          <Skeleton className="mt-3 h-3 w-40" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ heightClass = "h-64", className = "" }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={`min-w-0 rounded-card border border-border bg-surface p-5 shadow-card ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-56 max-w-full" />
        </div>
        <Skeleton className="h-7 w-24 rounded-full" />
      </div>
      <Skeleton className={`mt-5 w-full rounded-xl ${heightClass}`} />
    </div>
  );
}

export function TableSkeleton({ rows = 6, columns = 5, className = "" }) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t("common.loading", "Loading...")}
      className={`overflow-hidden min-w-0 rounded-card border border-border bg-surface shadow-card ${className}`}
    >
      <div className="border-b border-border bg-surface-muted px-4 py-3.5">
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
                className={`h-3.5 ${
                  cIdx === 0 ? "w-4/5" : cIdx === columns - 1 ? "w-1/2" : "w-3/5"
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function InlineLoadingBar({ label, className = "" }) {
  const { t } = useTranslation();
  const text = label || t("common.refreshing", "Refreshing...");
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-xs font-semibold text-brand-700 shadow-xs ${className}`}
    >
      <Spinner size="xs" />
      <span>{text}</span>
    </div>
  );
}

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
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-28 rounded-control" />
          <Skeleton className="h-10 w-32 rounded-control" />
        </div>
      </div>

      {variant === "dashboard" ? (
        <>
          <div className="grid gap-5 lg:grid-cols-12">
            <ChartSkeleton className="lg:col-span-8" />
            <Skeleton className="h-72 w-full rounded-card lg:col-span-4" />
          </div>
          <CardSkeleton count={3} columnsClass="grid gap-5 sm:grid-cols-3" />
        </>
      ) : null}

      {variant === "table" ? (
        <>
          <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card">
            <div className="grid gap-3 sm:grid-cols-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </div>
          <TableSkeleton rows={6} columns={5} />
        </>
      ) : null}

      {variant === "detail" || variant === "form" ? (
        <div className="min-w-0 rounded-card border border-border bg-surface p-6 shadow-card space-y-4">
          <Skeleton className="h-5 w-44" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
          <Skeleton className="h-28 w-full" />
        </div>
      ) : null}
    </div>
  );
}
