"use client";

import { X } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { ScrollableBody } from "@/components/ui/OverlayShell";

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  size = "md",
  footer,
  resetKey,
  children,
}) {
  if (!open) return null;

  const widthClass = size === "lg" ? "max-w-[640px]" : "max-w-[520px]";

  return (
    <ModalDialog
      label={title || "Detail drawer"}
      onDismiss={onClose}
      className={`vv-drawer ${widthClass}`}
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border bg-porcelain px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 className="font-display truncate text-lg font-bold tracking-tight text-ink">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 truncate text-xs text-ink-muted">{subtitle}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close drawer"
          className="grid size-9 shrink-0 place-items-center rounded-control border border-border bg-surface text-ink-muted transition hover:bg-surface-muted hover:text-ink"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <ScrollableBody resetKey={resetKey} className="px-5 py-5 sm:px-6">
        {children}
      </ScrollableBody>

      {footer ? (
        <div className="shrink-0 border-t border-border bg-porcelain px-5 py-4 sm:px-6">
          {footer}
        </div>
      ) : null}
    </ModalDialog>
  );
}
