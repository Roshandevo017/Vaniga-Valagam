"use client";

import { useLayoutEffect, useRef } from "react";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useBodyScrollLock } from "./OverlayShell";

// Mount only while open. Native dialogs keep focus inside the topmost overlay
// and restore it to the trigger when the overlay closes.
export function ModalDialog({ label, labelledBy, onDismiss, className, initialFocusRef, children }) {
  const ref = useRef(null);
  const { registerDialog } = useFlash();
  useBodyScrollLock(true);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    initialFocusRef?.current?.focus({ preventScroll: true });
    const unregister = registerDialog?.(dialog);
    return () => {
      unregister?.();
      dialog.close();
    };
  }, [initialFocusRef, registerDialog]);

  return (
    <dialog
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      aria-labelledby={labelledBy}
      className={className}
      onKeyDown={event => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) onDismiss();
      }}
    >
      {children}
    </dialog>
  );
}
