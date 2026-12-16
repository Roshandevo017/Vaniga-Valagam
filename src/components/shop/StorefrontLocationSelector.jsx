"use client";

import { ChevronDown, MapPin } from "lucide-react";

/**
 * Compact storefront location selector for Desktop (two-line control)
 * and Mobile (compact row) that opens the BranchSelectionDrawer.
 */
export function StorefrontLocationSelector({
  branchName = "",
  city = "",
  open = false,
  onClick,
  variant = "desktop",
}) {
  const displayName = branchName || "Select branch";

  if (variant === "mobile") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-expanded={open}
        aria-label={`Shopping from ${displayName}. Change branch`}
        className="flex min-h-[40px] w-full items-center justify-between gap-2 border-t border-border/80 bg-porcelain/90 px-4 py-1.5 text-left text-xs transition hover:bg-surface-muted md:hidden"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="text-ink-muted">Shopping from:</span>
          <span className="truncate font-semibold text-ink">{displayName}</span>
          {city ? (
            <span className="hidden truncate text-ink-muted sm:inline">
              · {city}
            </span>
          ) : null}
        </span>
        <span className="shrink-0 font-semibold text-primary">Change</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={`Shopping from ${displayName}. Choose branch`}
      className="hidden min-h-[40px] max-w-[230px] items-center gap-2 rounded-control border border-border/80 bg-surface/85 px-2.5 py-1 text-left transition duration-150 hover:border-border-strong hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/25 md:inline-flex"
    >
      <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-[10px] font-medium text-ink-muted">
          Shopping from
        </span>
        <span className="truncate text-xs font-semibold text-ink">
          {displayName}
          {city ? ` · ${city}` : ""}
        </span>
      </span>
      <ChevronDown
        className={`ml-0.5 size-3.5 shrink-0 text-ink-muted transition-transform duration-200 ${
          open ? "rotate-180" : ""
        }`}
        aria-hidden="true"
      />
    </button>
  );
}
