"use client";

import { useEffect, useRef, useState } from "react";
import { BusinessSearch } from "./BusinessSearch";

function getInitials(name) {
  const words = String(name || "B")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ""}${words[1][0] || ""}`.toUpperCase();
}

export function WorkspaceSwitcherMenu({
  isOpen,
  loading,
  switching,
  error,
  isSuperAdmin,
  activeWorkspace,
  businesses,
  onSelectSuperAdmin,
  onSelectBusiness,
  onClose,
}) {
  const [query, setQuery] = useState("");
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      const t = setTimeout(() => searchInputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? businesses.filter((b) =>
        [b.name, b.slug].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
      )
    : businesses;

  const isSuperAdminActive = activeWorkspace?.type === "SUPER_ADMIN";

  return (
    <div
      role="dialog"
      aria-label="Switch workspace"
      className="absolute right-0 bottom-full left-0 z-50 mb-2 overflow-hidden rounded-2xl border border-border bg-surface shadow-xl transition-all duration-150"
    >
      {isSuperAdmin ? (
        <div className="border-b border-border p-2">
          <button
            type="button"
            disabled={switching}
            onClick={onSelectSuperAdmin}
            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
              isSuperAdminActive
                ? "bg-brand-600 text-white"
                : "text-ink hover:bg-brand-50 hover:text-brand-700"
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                />
              </svg>
              <span className="truncate">Super Admin Console</span>
            </span>
            {isSuperAdminActive ? (
              <span className="text-[10px] font-bold uppercase">Active</span>
            ) : null}
          </button>
        </div>
      ) : null}

      <div className="border-b border-border/70 p-2">
        <BusinessSearch value={query} onChange={setQuery} inputRef={searchInputRef} />
      </div>

      <div className="sidebar-scroll max-h-56 overflow-y-auto p-1.5">
        {loading ? (
          <div className="px-3 py-4 text-center text-xs text-ink-subtle">
            Loading businesses...
          </div>
        ) : error ? (
          <div className="px-3 py-3 text-center text-xs text-rose-600">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="px-3 py-4 text-center text-xs text-ink-subtle">
            No matching businesses found.
          </div>
        ) : (
          filtered.map((biz) => {
            const isActive =
              activeWorkspace?.type === "BUSINESS" && activeWorkspace?.id === biz.id;
            return (
              <button
                key={biz.id}
                type="button"
                disabled={switching}
                onClick={() => onSelectBusiness(biz)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                  isActive
                    ? "bg-brand-50 font-bold text-brand-700"
                    : "font-medium text-ink hover:bg-surface-subtle"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {biz.logoUrl ? (
                    <img
                      src={biz.logoUrl}
                      alt={biz.name}
                      className="h-6 w-6 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold ${
                        isActive
                          ? "bg-brand-600 text-white"
                          : "bg-surface-subtle text-ink-muted"
                      }`}
                    >
                      {getInitials(biz.name)}
                    </span>
                  )}
                  <span className="truncate">{biz.name}</span>
                </span>
                {isActive ? (
                  <svg
                    className="h-3.5 w-3.5 shrink-0 text-brand-700"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
