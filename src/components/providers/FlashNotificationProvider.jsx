"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";

export const DEFAULT_FLASH_DURATION_MS = 5000;

const DEFAULT_DURATIONS = {
  success: DEFAULT_FLASH_DURATION_MS,
  info: DEFAULT_FLASH_DURATION_MS,
  warning: DEFAULT_FLASH_DURATION_MS,
  error: DEFAULT_FLASH_DURATION_MS,
  loading: 0,
};

const SWIPE_DISMISS_THRESHOLD_PX = 88;
const EXIT_ANIMATION_FALLBACK_MS = 240;

const FlashNotificationContext = createContext({
  notifications: [],
  hasActiveError: false,
  notify: () => "",
  success: () => "",
  error: () => "",
  warning: () => "",
  info: () => "",
  loading: () => "",
  update: () => {},
  dismiss: () => {},
  dismissAll: () => {},
});

let counter = 0;
function nextId() {
  counter += 1;
  return `flash_${Date.now()}_${counter}`;
}

export function dispatchFlash(payload) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("vaniga:flash", { detail: payload }));
}

const ACCENT_STYLES = {
  success: {
    border: "border-emerald-500/25 dark:border-emerald-400/20",
    iconBg: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    ringColor: "var(--color-success-600, #059669)",
    bloom: "bg-emerald-500/25 dark:bg-emerald-400/20",
    actionBtn: "text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300",
    progress: "bg-emerald-500",
  },
  error: {
    border: "border-red-500/25 dark:border-red-400/20",
    iconBg: "bg-red-500/12 text-red-600 dark:text-red-400",
    ringColor: "var(--color-danger-600, #e11d48)",
    bloom: "bg-red-500/25 dark:bg-red-400/20",
    actionBtn: "text-red-700 hover:bg-red-500/10 dark:text-red-300",
    progress: "bg-red-500",
  },
  warning: {
    border: "border-amber-500/30 dark:border-amber-400/25",
    iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    ringColor: "var(--color-warning-600, #d97706)",
    bloom: "bg-amber-500/25 dark:bg-amber-400/20",
    actionBtn: "text-amber-700 hover:bg-amber-500/10 dark:text-amber-300",
    progress: "bg-amber-500",
  },
  info: {
    border: "border-sky-500/25 dark:border-sky-400/20",
    iconBg: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    ringColor: "var(--color-aqua-600, #0891b2)",
    bloom: "bg-sky-500/25 dark:bg-sky-400/20",
    actionBtn: "text-sky-700 hover:bg-sky-500/10 dark:text-sky-300",
    progress: "bg-sky-500",
  },
  loading: {
    border: "border-brand-500/25 dark:border-brand-400/20",
    iconBg: "bg-brand-500/12 text-brand-600 dark:text-brand-400",
    ringColor: "var(--color-brand-600, #7d2ae8)",
    bloom: "bg-brand-500/25 dark:bg-brand-400/20",
    actionBtn: "text-brand-700 hover:bg-brand-500/10 dark:text-brand-300",
    progress: "bg-brand-500",
  },
};

function FlashIcon({ type }) {
  switch (type) {
    case "success":
      return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case "error":
      return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
        </svg>
      );
    case "warning":
      return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4m0 4h.01" />
        </svg>
      );
    case "loading":
      return (
        <svg className="h-4 w-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
          <path className="opacity-85" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
        </svg>
      );
    default:
      return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-4m0-4h.01" />
        </svg>
      );
  }
}

function FlashNotificationItem({
  item,
  onDismiss,
  onFinalizeDismiss,
  onHoldChange,
  registerNode,
}) {
  const [actionBusy, setActionBusy] = useState(false);
  const [swipeX, setSwipeX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const cardRef = useRef(null);
  const holdsRef = useRef(new Set());
  const dragRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    swiping: false,
  });

  const style = ACCENT_STYLES[item.type] || ACCENT_STYLES.info;
  const isError = item.type === "error";
  const hasAutoDismiss =
    item.type !== "loading" &&
    !item.persistent &&
    typeof item.duration === "number" &&
    item.duration > 0;

  useEffect(() => {
    registerNode(item.id, cardRef.current);
    return () => registerNode(item.id, null);
  }, [item.id, registerNode]);

  const setHold = useCallback(
    (reason, active) => {
      if (active) {
        if (holdsRef.current.has(reason)) return;
        holdsRef.current.add(reason);
      } else {
        if (!holdsRef.current.has(reason)) return;
        holdsRef.current.delete(reason);
      }
      setIsPaused(holdsRef.current.size > 0);
      onHoldChange(item.id, reason, active);
    },
    [item.id, onHoldChange]
  );

  const handlePointerEnter = (e) => {
    if (e.pointerType === "touch") return;
    setHold("hover", true);
  };

  const handlePointerLeave = (e) => {
    if (e.pointerType === "touch") return;
    setHold("hover", false);
  };

  const handlePointerDown = (e) => {
    if (item.exiting) return;
    if (e.target && typeof e.target.closest === "function" && e.target.closest("button, a")) {
      return;
    }
    setHold("touch", true);

    if (item.dismissible !== false) {
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        swiping: false,
      };
    }
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId || item.exiting) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.swiping && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      drag.swiping = true;
      setIsSwiping(true);
    }
    if (drag.swiping) {
      setSwipeX(dx);
    }
  };

  const endPointerInteraction = (e) => {
    const drag = dragRef.current;
    if (drag.active && drag.pointerId === e.pointerId) {
      const shouldDismiss = drag.swiping && Math.abs(swipeX) >= SWIPE_DISMISS_THRESHOLD_PX;
      dragRef.current = {
        active: false,
        pointerId: null,
        startX: 0,
        startY: 0,
        swiping: false,
      };
      setIsSwiping(false);
      if (shouldDismiss) {
        onDismiss(item.id);
        return;
      }
      setSwipeX(0);
    }
    setHold("touch", false);
  };

  const handleFocusCapture = () => {
    setHold("focus", true);
  };

  const handleBlurCapture = (e) => {
    if (e.currentTarget && e.currentTarget.contains(e.relatedTarget)) return;
    setHold("focus", false);
  };

  async function handleAction() {
    if (!item.action?.onClick || actionBusy) return;
    setActionBusy(true);
    try {
      await item.action.onClick();
      if (item.action.dismissOnSuccess !== false) {
        onDismiss(item.id);
      }
    } finally {
      setActionBusy(false);
    }
  }

  const swipeStyle = isSwiping
    ? {
        transform: `translate3d(${swipeX}px, 0, 0)`,
        opacity: Math.max(0.2, 1 - Math.abs(swipeX) / 180),
        transition: "none",
      }
    : !item.exiting && isPaused
    ? {
        transform: "translate3d(0, -2px, 0)",
        transition: "transform 160ms ease-out, opacity 160ms ease-out, box-shadow 160ms ease-out",
      }
    : {
        transition: "transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out",
      };

  const animationClass = item.exiting ? "vv-flash-exit" : "vv-flash-enter";

  return (
    <div
      ref={cardRef}
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      tabIndex={0}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPointerInteraction}
      onPointerCancel={endPointerInteraction}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      onAnimationEnd={(e) => {
        if (item.exiting && e.target === e.currentTarget) {
          onFinalizeDismiss(item.id);
        }
      }}
      style={{
        touchAction: "pan-y",
        ...swipeStyle,
      }}
      className={`pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-2xl border ${style.border} vv-flash-glass p-3.5 text-ink ${
        isPaused && !item.exiting ? "vv-flash-glass-paused" : ""
      } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${animationClass}`}
    >
      {item.type === "loading" ? (
        <div
          aria-hidden="true"
          className="vv-flash-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-brand-500/10 to-transparent"
        />
      ) : null}

      <div key={item.type} className="vv-flash-crossfade flex min-w-0 flex-1 items-start gap-3">
        <div className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center">
          <div
            aria-hidden="true"
            className={`vv-flash-bloom pointer-events-none absolute inset-0 rounded-full blur-md ${style.bloom}`}
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 36 36"
            className="pointer-events-none absolute inset-0 h-9 w-9 -rotate-90"
          >
            <circle
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="text-border/45"
            />
            <circle
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke={style.ringColor}
              strokeWidth="2"
              strokeLinecap="round"
              className="vv-flash-ring"
            />
          </svg>
          <span
            className={`relative flex h-7 w-7 items-center justify-center rounded-full ${style.iconBg}`}
          >
            <FlashIcon type={item.type} />
          </span>
        </div>

        <div className="min-w-0 flex-1">
          {item.title ? (
            <p className="text-xs font-bold leading-snug text-ink break-words">{item.title}</p>
          ) : null}
          {item.message ? (
            <p className={`${item.title ? "mt-0.5 text-[11px] text-ink-muted" : "text-xs font-semibold text-ink"} leading-relaxed break-words`}>
              {item.message}
            </p>
          ) : null}

          {item.action?.label ? (
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleAction}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50 ${style.actionBtn}`}
              >
                {actionBusy ? "..." : item.action.label}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {item.dismissible !== false ? (
        <button
          type="button"
          onClick={() => onDismiss(item.id)}
          aria-label="Dismiss notification"
          className="shrink-0 rounded-lg p-1 text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      ) : null}

      {hasAutoDismiss ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-black/[0.06] dark:bg-white/[0.08]"
        >
          <div
            key={`${item.id}-${item.timerGeneration || 0}`}
            className={`vv-flash-progress-bar h-full w-full ${style.progress}`}
            style={{
              animationDuration: `${item.duration}ms`,
              animationPlayState: isPaused || item.exiting ? "paused" : "running",
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

export function FlashNotificationProvider({ children }) {
  const pathname = usePathname();
  const [notifications, setNotifications] = useState([]);
  const timerMetaRef = useRef(new Map());
  const holdsMapRef = useRef(new Map());
  const exitTimersRef = useRef(new Map());
  const nodeMapRef = useRef(new Map());
  const prevTopsRef = useRef(new Map());
  const prevPathRef = useRef(pathname);

  const registerNode = useCallback((id, el) => {
    if (el) {
      nodeMapRef.current.set(id, el);
    } else {
      nodeMapRef.current.delete(id);
      prevTopsRef.current.delete(id);
    }
  }, []);

  // FLIP transition for smooth stack reflow when notifications enter or exit
  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const nextTops = new Map();
    for (const [id, el] of nodeMapRef.current.entries()) {
      const top = el.getBoundingClientRect().top;
      nextTops.set(id, top);
      const prevTop = prevTopsRef.current.get(id);
      if (!reduced && prevTop !== undefined) {
        const delta = prevTop - top;
        if (Math.abs(delta) > 1) {
          el.style.transform = `translate3d(0, ${delta}px, 0)`;
          el.style.transition = "none";
          requestAnimationFrame(() => {
            el.style.transform = "";
            el.style.transition = "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)";
          });
        }
      }
    }
    prevTopsRef.current = nextTops;
  }, [notifications]);

  const clearTimer = useCallback((id) => {
    const meta = timerMetaRef.current.get(id);
    if (meta?.timerId) {
      clearTimeout(meta.timerId);
    }
    timerMetaRef.current.delete(id);
    holdsMapRef.current.delete(id);
  }, []);

  const clearExitTimer = useCallback((id) => {
    const t = exitTimersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      exitTimersRef.current.delete(id);
    }
  }, []);

  const finalizeDismiss = useCallback(
    (id) => {
      clearTimer(id);
      clearExitTimer(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    },
    [clearTimer, clearExitTimer]
  );

  const dismiss = useCallback(
    (id) => {
      clearTimer(id);
      setNotifications((prev) => {
        const target = prev.find((n) => n.id === id);
        if (!target || target.exiting) return prev;
        return prev.map((n) => (n.id === id ? { ...n, exiting: true } : n));
      });
      if (!exitTimersRef.current.has(id)) {
        const fallback = setTimeout(() => {
          finalizeDismiss(id);
        }, EXIT_ANIMATION_FALLBACK_MS);
        exitTimersRef.current.set(id, fallback);
      }
    },
    [clearTimer, finalizeDismiss]
  );

  const dismissAll = useCallback(() => {
    for (const id of timerMetaRef.current.keys()) {
      clearTimer(id);
    }
    for (const id of exitTimersRef.current.keys()) {
      clearExitTimer(id);
    }
    setNotifications([]);
  }, [clearTimer, clearExitTimer]);

  const scheduleAutoDismiss = useCallback(
    (id, duration) => {
      clearTimer(id);
      if (typeof duration === "number" && duration > 0) {
        const now = Date.now();
        const timerId = setTimeout(() => {
          dismiss(id);
        }, duration);
        timerMetaRef.current.set(id, {
          duration,
          remaining: duration,
          startedAt: now,
          paused: false,
          timerId,
        });
      }
    },
    [clearTimer, dismiss]
  );

  const handleHoldChange = useCallback(
    (id, reason, active) => {
      let holds = holdsMapRef.current.get(id);
      if (!holds) {
        holds = new Set();
        holdsMapRef.current.set(id, holds);
      }
      if (active) {
        holds.add(reason);
      } else {
        holds.delete(reason);
      }

      const meta = timerMetaRef.current.get(id);
      if (!meta || meta.duration <= 0) return;

      const now = Date.now();
      if (holds.size > 0) {
        if (meta.paused) return;
        if (meta.timerId) {
          clearTimeout(meta.timerId);
          meta.timerId = null;
        }
        const elapsed = Math.max(0, now - meta.startedAt);
        meta.remaining = Math.max(0, meta.remaining - elapsed);
        meta.paused = true;
      } else {
        if (!meta.paused) return;
        meta.paused = false;
        if (meta.remaining <= 0) {
          dismiss(id);
          return;
        }
        meta.startedAt = now;
        meta.timerId = setTimeout(() => {
          dismiss(id);
        }, meta.remaining);
      }
    },
    [dismiss]
  );

  const notify = useCallback(
    (opts) => {
      const normalized =
        typeof opts === "string" ? { type: "info", message: opts } : { ...opts };
      const type = normalized.type || "info";
      const title = normalized.title ? String(normalized.title) : "";
      const message = normalized.message ? String(normalized.message) : "";
      const dedupeKey =
        normalized.dedupeKey || `${type}::${title}::${message}`;
      const isPersistent = Boolean(normalized.persistent) || type === "loading";
      const duration = isPersistent
        ? 0
        : normalized.duration !== undefined
        ? Number(normalized.duration) || 0
        : DEFAULT_DURATIONS[type] ?? DEFAULT_FLASH_DURATION_MS;

      let assignedId = null;
      setNotifications((prev) => {
        const existing = prev.find((n) => n.dedupeKey === dedupeKey && !n.exiting);
        if (existing) {
          assignedId = existing.id;
          scheduleAutoDismiss(existing.id, duration);
          return prev.map((n) =>
            n.id === existing.id
              ? {
                  ...n,
                  duration,
                  persistent: isPersistent,
                  timerGeneration: (n.timerGeneration || 0) + 1,
                }
              : n
          );
        }
        const id = nextId();
        assignedId = id;
        const item = {
          id,
          type,
          title,
          message,
          dedupeKey,
          duration,
          persistent: isPersistent,
          timerGeneration: 0,
          exiting: false,
          dismissible: normalized.dismissible !== false,
          action: normalized.action || null,
        };
        scheduleAutoDismiss(id, duration);
        const nextList = [item, ...prev];
        if (nextList.length > 5) {
          for (const evicted of nextList.slice(5)) {
            clearTimer(evicted.id);
            clearExitTimer(evicted.id);
          }
        }
        return nextList.slice(0, 5);
      });

      return assignedId;
    },
    [scheduleAutoDismiss, clearTimer, clearExitTimer]
  );

  const update = useCallback(
    (id, patch) => {
      if (!id) return;
      setNotifications((prev) =>
        prev.map((n) => {
          if (n.id !== id) return n;
          const nextType = patch.type || n.type;
          const nextPersistent =
            patch.persistent !== undefined
              ? Boolean(patch.persistent)
              : nextType === "loading"
              ? true
              : false;
          const nextDuration = nextPersistent
            ? 0
            : patch.duration !== undefined
            ? Number(patch.duration) || 0
            : DEFAULT_DURATIONS[nextType] ?? DEFAULT_FLASH_DURATION_MS;
          scheduleAutoDismiss(id, nextDuration);
          return {
            ...n,
            ...patch,
            type: nextType,
            persistent: nextPersistent,
            duration: nextDuration,
            exiting: false,
            timerGeneration: (n.timerGeneration || 0) + 1,
          };
        })
      );
    },
    [scheduleAutoDismiss]
  );

  const success = useCallback(
    (message, opts = {}) => notify({ ...opts, type: "success", message }),
    [notify]
  );
  const error = useCallback(
    (message, opts = {}) => notify({ ...opts, type: "error", message }),
    [notify]
  );
  const warning = useCallback(
    (message, opts = {}) => notify({ ...opts, type: "warning", message }),
    [notify]
  );
  const info = useCallback(
    (message, opts = {}) => notify({ ...opts, type: "info", message }),
    [notify]
  );
  const loading = useCallback(
    (message, opts = {}) =>
      notify({ ...opts, type: "loading", duration: 0, persistent: true, message }),
    [notify]
  );

  useEffect(() => {
    const onFlashEvent = (e) => {
      if (e?.detail) notify(e.detail);
    };
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      setNotifications((prev) => {
        const top = prev.find((n) => !n.exiting && n.dismissible !== false);
        if (!top) return prev;
        clearTimer(top.id);
        if (!exitTimersRef.current.has(top.id)) {
          const fallback = setTimeout(() => {
            finalizeDismiss(top.id);
          }, EXIT_ANIMATION_FALLBACK_MS);
          exitTimersRef.current.set(top.id, fallback);
        }
        return prev.map((n) => (n.id === top.id ? { ...n, exiting: true } : n));
      });
    };

    window.addEventListener("vaniga:flash", onFlashEvent);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("vaniga:flash", onFlashEvent);
      window.removeEventListener("keydown", onKeyDown);
      for (const meta of timerMetaRef.current.values()) {
        if (meta?.timerId) clearTimeout(meta.timerId);
      }
      timerMetaRef.current.clear();
      holdsMapRef.current.clear();
      for (const exitTimer of exitTimersRef.current.values()) {
        clearTimeout(exitTimer);
      }
      exitTimersRef.current.clear();
    };
  }, [notify, clearTimer, finalizeDismiss]);

  const hasActiveError = useMemo(
    () => notifications.some((n) => n.type === "error" && !n.exiting),
    [notifications]
  );

  // Clear stale error notifications when navigating to a new route
  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      setNotifications((prev) => {
        const next = [];
        for (const n of prev) {
          if (n.type === "error") {
            clearTimer(n.id);
            clearExitTimer(n.id);
          } else {
            next.push(n);
          }
        }
        return next;
      });
    }
  }, [pathname, clearTimer, clearExitTimer]);

  const value = useMemo(
    () => ({
      notifications,
      hasActiveError,
      notify,
      success,
      error,
      warning,
      info,
      loading,
      update,
      dismiss,
      dismissAll,
    }),
    [
      notifications,
      hasActiveError,
      notify,
      success,
      error,
      warning,
      info,
      loading,
      update,
      dismiss,
      dismissAll,
    ]
  );

  return (
    <FlashNotificationContext.Provider value={value}>
      {children}
      {/* Global FlashNotificationContainer */}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-3 top-[4.35rem] z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-full sm:max-w-sm"
      >
        {notifications.map((item) => (
          <FlashNotificationItem
            key={item.id}
            item={item}
            onDismiss={dismiss}
            onFinalizeDismiss={finalizeDismiss}
            onHoldChange={handleHoldChange}
            registerNode={registerNode}
          />
        ))}
      </div>
    </FlashNotificationContext.Provider>
  );
}

export function useFlash() {
  return useContext(FlashNotificationContext);
}

/**
 * Bridges local component error/success state to the centralized flash notification
 * system and top-header ErrorIndicatorLine without duplicating or altering business logic.
 */
export function useSyncedFlash(errorMsg, successMsg, options = {}) {
  const { error, success } = useFlash();
  const prevErrRef = useRef("");
  const prevOkRef = useRef("");
  const errorTitle = options.errorTitle || "Action Failed";
  const successTitle = options.successTitle || "Success";

  useEffect(() => {
    const msg = String(errorMsg || "").trim();
    if (msg && msg !== prevErrRef.current) {
      error(msg, { title: errorTitle });
    }
    prevErrRef.current = msg;
  }, [errorMsg, error, errorTitle]);

  useEffect(() => {
    const msg = String(successMsg || "").trim();
    if (msg && msg !== prevOkRef.current) {
      success(msg, { title: successTitle });
    }
    prevOkRef.current = msg;
  }, [successMsg, success, successTitle]);
}
