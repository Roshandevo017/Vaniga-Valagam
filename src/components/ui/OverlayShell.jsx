"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

let activeBodyLocks = 0;
let previousBodyOverflow = "";

/**
 * Reference-counted body scroll lock for open drawers and modals.
 * Prevents background page scroll bleeding on desktop and mobile touch devices.
 */
export function useBodyScrollLock(locked) {
  useEffect(() => {
    if (!locked || typeof document === "undefined") return;
    if (activeBodyLocks === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    activeBodyLocks += 1;

    return () => {
      activeBodyLocks = Math.max(0, activeBodyLocks - 1);
      if (activeBodyLocks === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }
    };
  }, [locked]);
}

/**
 * Scrollable drawer/modal body container that preserves scrollTop across React rerenders
 * and state updates, resetting to top only when `resetKey` genuinely changes.
 */
export function ScrollableBody({
  resetKey,
  className = "",
  children,
  ...rest
}) {
  const containerRef = useRef(null);
  const scrollTopRef = useRef(0);
  const prevResetKeyRef = useRef(resetKey);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      scrollTopRef.current = 0;
      el.scrollTop = 0;
      return;
    }

    if (scrollTopRef.current > 0 && el.scrollTop !== scrollTopRef.current) {
      el.scrollTop = scrollTopRef.current;
    }
  });

  const handleScroll = (e) => {
    scrollTopRef.current = e.currentTarget.scrollTop;
    if (typeof rest.onScroll === "function") {
      rest.onScroll(e);
    }
  };

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${className}`}
      style={{ WebkitOverflowScrolling: "touch", ...rest.style }}
    >
      {children}
    </div>
  );
}
