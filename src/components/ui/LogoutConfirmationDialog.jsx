"use client";

import { useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2, LogOut, X } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { DURATION, EASE } from "@/lib/motion/tokens";

/**
 * Reusable global logout confirmation dialog.
 * - Uses native ModalDialog for focus trapping, Escape cancellation, and focus restoration.
 * - Prevents double submission, displays loading and recoverable error feedback.
 * - Never executes logout before explicit confirmation.
 */
export function LogoutConfirmationDialog({
  open,
  onCancel,
  onConfirm,
  title = "Sign out?",
  description = "Are you sure you want to sign out of your account?",
  cancelLabel = "Cancel",
  confirmLabel = "Sign Out",
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancelBtnRef = useRef(null);
  const titleId = useId();
  const descId = useId();
  const prefersReducedMotion = useReducedMotion();

  if (!open) return null;

  const handleClose = () => {
    if (busy) return;
    setError("");
    onCancel?.();
  };

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await onConfirm?.();
      if (result && result.ok === false) {
        setError(result.error || "Unable to sign out right now. Please try again.");
        setBusy(false);
        return;
      }
      setBusy(false);
    } catch (err) {
      setError(err?.message || "Unable to sign out right now. Please try again.");
      setBusy(false);
    }
  };

  return (
    <ModalDialog
      labelledBy={titleId}
      onDismiss={handleClose}
      initialFocusRef={cancelBtnRef}
      className="m-auto w-[min(420px,calc(100vw-2rem))] rounded-[20px] border border-border bg-surface p-0 text-ink shadow-elevated backdrop:bg-[#0C2922]/52 backdrop:backdrop-blur-[3px]"
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          duration: prefersReducedMotion ? 0 : DURATION.modal,
          ease: EASE.entrance,
        }}
        className="relative p-6"
        aria-describedby={descId}
      >
        <div className="flex items-start justify-between gap-3">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-surface-muted text-ink"
          >
            <LogOut className="size-[18px]" />
          </span>

          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            aria-label="Close dialog"
            className="grid size-8 shrink-0 place-items-center rounded-control border border-transparent text-ink-muted transition duration-150 hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <h2
          id={titleId}
          className="font-display mt-4 text-lg font-bold tracking-tight text-ink"
        >
          {title}
        </h2>
        <p id={descId} className="mt-1.5 text-sm leading-relaxed text-ink-muted">
          {description}
        </p>

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {error}
          </div>
        ) : null}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={handleClose}
            disabled={busy}
            className="inline-flex min-h-[42px] items-center justify-center rounded-control border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition duration-150 hover:bg-surface-muted active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            aria-busy={busy}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-control bg-forest px-5 py-2 text-sm font-semibold text-[#FAF9F6] shadow-card transition duration-150 hover:bg-forest-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Signing out...</span>
              </>
            ) : (
              <span>{confirmLabel}</span>
            )}
          </button>
        </div>
      </motion.div>
    </ModalDialog>
  );
}
