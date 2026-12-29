"use client";

import { useRef, useState } from "react";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { BusinessSearch } from "./BusinessSearch";

function getInitials(name) {
  const words = String(name || "B")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "B";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ""}${words[1][0] || ""}`.toUpperCase();
}

export function WorkspaceSwitcherMenu({
  loading,
  switching,
  error,
  isSuperAdmin,
  canCreateBusiness = false,
  activeWorkspace,
  businesses,
  pendingApplications = [],
  onSelectSuperAdmin,
  onSelectBusiness,
  onAddBusiness,
  onClose,
}) {
  const [query, setQuery] = useState("");
  const searchInputRef = useRef(null);
  const { t } = useTranslation();

  const q = query.trim().toLowerCase();
  const filtered = q
    ? businesses.filter((b) =>
        [b.name, b.slug, b.businessType]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      )
    : businesses;

  const isSuperAdminActive = activeWorkspace?.type === "SUPER_ADMIN";

  return (
    <ModalDialog
      initialFocusRef={searchInputRef}
      label={t("navigation.workspace.switcherTitle")}
      onDismiss={onClose}
      className="m-auto max-h-[88dvh] w-[min(26rem,92vw)] overflow-y-auto overscroll-contain rounded-card border border-border bg-elevated p-4 text-ink shadow-prompt backdrop:bg-(--scrim)"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-medium">{t("navigation.workspace.switcherTitle")}</h2>
        <button type="button" disabled={switching} onClick={onClose} aria-label={t("common.close")} className="size-11 shrink-0 rounded-control text-2xl hover:bg-surface-subtle">&times;</button>
      </div>
      <BusinessSearch value={query} onChange={setQuery} inputRef={searchInputRef} />
      {isSuperAdmin ? (
        <div className="border-b border-border p-2">
          <button
            type="button"
            disabled={loading || switching}
            aria-current={isSuperAdminActive || undefined}
            onClick={onSelectSuperAdmin}
            className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left text-sm font-semibold transition-colors ${
              isSuperAdminActive
                ? "bg-primary text-on-primary"
                : "text-ink hover:bg-brand-50 hover:text-accent"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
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
              <span className="[overflow-wrap:anywhere]">{t("navigation.workspace.superAdminConsole")}</span>
            </span>
            {isSuperAdminActive ? (
              <span className="text-[10px] font-bold uppercase">{t("navigation.workspace.current")}</span>
            ) : null}
          </button>
        </div>
      ) : null}

      <div aria-busy={loading || switching} className="mt-2 space-y-1">
        {loading ? (
          <div className="px-3 py-4 text-center text-xs text-ink-subtle">
            {t("common.loading")}
          </div>
        ) : error ? (
          <div role="alert" className="px-3 py-3 text-center text-sm text-danger">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="px-3 py-4 text-center text-xs text-ink-subtle">
            {t("navigation.workspace.noBusinesses")}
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
                aria-current={isActive || undefined}
                onClick={() => onSelectBusiness(biz)}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left text-sm transition-colors ${
                  isActive
                    ? "bg-brand-50 font-bold text-accent"
                    : "font-medium text-ink hover:bg-surface-subtle"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {biz.logoUrl ? (
                    <img
                      src={biz.logoUrl}
                      alt=""
                      width={24}
                      height={24}
                      loading="lazy"
                      decoding="async"
                      className="h-6 w-6 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold ${
                        isActive
                          ? "bg-primary text-on-primary"
                          : "bg-surface-subtle text-ink-muted"
                      }`}
                    >
                      {getInitials(biz.name)}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block [overflow-wrap:anywhere]">{biz.name}</span>
                    {biz.businessType ? (
                      <span className="block truncate text-[11px] font-normal text-ink-muted">
                        {biz.businessType}
                      </span>
                    ) : null}
                  </span>
                </span>
                {isActive ? (
                  <svg
                    className="h-3.5 w-3.5 shrink-0 text-accent"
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

      {pendingApplications.length > 0 ? (
        <div className="mt-3 border-t border-border pt-3">
          <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Applications
          </p>
          <div className="space-y-1.5">
            {pendingApplications.map((app) => {
              const isRejected = app.status === "REJECTED";
              return (
                <div
                  key={app.id}
                  aria-disabled="true"
                  className="rounded-control border border-border bg-surface-subtle px-3 py-2 text-left text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-ink">
                      {app.name}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        isRejected
                          ? "bg-danger/10 text-danger"
                          : "bg-warning-50 text-warning"
                      }`}
                    >
                      {isRejected ? "Rejected" : "Pending Approval"}
                    </span>
                  </div>
                  {app.businessType ? (
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                      {app.businessType}
                    </p>
                  ) : null}
                  {isRejected && app.statusReason ? (
                    <p className="mt-1 text-[11px] text-danger">
                      Reason: {app.statusReason}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {canCreateBusiness && onAddBusiness ? (
        <div className="mt-3 border-t border-border pt-3">
          <button
            type="button"
            disabled={switching}
            onClick={onAddBusiness}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-control border border-dashed border-primary/50 bg-brand-50 px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-brand-100 disabled:opacity-60"
          >
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
            </svg>
            <span>Add New Business</span>
          </button>
        </div>
      ) : null}
    </ModalDialog>
  );
}
