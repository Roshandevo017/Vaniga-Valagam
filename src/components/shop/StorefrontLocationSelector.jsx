"use client";

import { ChevronDown, Loader2, MapPin } from "lucide-react";

/**
 * Compact storefront location selector for Desktop (two-line control)
 * and Mobile (compact row) that opens the BranchSelectionDrawer.
 */
export function StorefrontLocationSelector({
  branchName = "",
  city = "",
  open = false,
  locating = false,
  onClick,
  variant = "desktop",
}) {
  const displayName = locating ? "Detecting branch..." : branchName || "Select branch";

  if (variant === "mobile") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-expanded={open}
        aria-label={`Shopping from ${displayName}. Change branch`}
        className="flex min-h-[40px] w-full items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--tint)] px-4 py-1.5 text-left text-xs transition hover:bg-[var(--surface-alt)] md:hidden"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {locating ? (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-[var(--brand)]" aria-hidden="true" />
          ) : (
            <MapPin className="size-3.5 shrink-0 text-[var(--brand)]" aria-hidden="true" />
          )}
          <span className="text-[var(--body)]">Shopping from:</span>
          <span className="truncate font-semibold text-[var(--ink)]">{displayName}</span>
          {city ? (
            <span className="hidden truncate text-[var(--body)] sm:inline">
              · {city}
            </span>
          ) : null}
        </span>
        <span className="shrink-0 font-semibold text-[var(--brand)]">Change</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={`Shopping from ${displayName}. Choose branch`}
      className="hidden min-h-[40px] max-w-[235px] items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--tint)] px-3 py-1 text-left transition duration-150 hover:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-primary/25 md:inline-flex"
    >
      {locating ? (
        <Loader2 className="size-4 shrink-0 animate-spin text-[var(--brand)]" aria-hidden="true" />
      ) : (
        <MapPin className="size-4 shrink-0 text-[var(--brand)]" aria-hidden="true" />
      )}
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-[10px] font-medium text-[var(--body)]">
          Shopping from
        </span>
        <span className="truncate text-xs font-semibold text-[var(--ink)]">
          {displayName}
          {city ? ` · ${city}` : ""}
        </span>
      </span>
      <ChevronDown
        className={`ml-0.5 size-3.5 shrink-0 text-[var(--body)] transition-transform duration-200 ${
          open ? "rotate-180" : ""
        }`}
        aria-hidden="true"
      />
    </button>
  );
}
