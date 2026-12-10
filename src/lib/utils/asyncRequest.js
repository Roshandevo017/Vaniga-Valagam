import { useCallback, useEffect, useRef } from "react";

export const DEFAULT_REQUEST_TIMEOUT_MS = 25000;

/**
 * Fetch JSON with timeout and external AbortSignal support.
 * Normalizes timeout and abort errors cleanly.
 */
export async function fetchJsonWithTimeout(
  url,
  { timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, signal, ...init } = {}
) {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(signal?.reason);
  };

  if (signal) {
    if (signal.aborted) {
      controller.abort(signal.reason);
    } else {
      signal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort("timeout");
        }, timeoutMs)
      : null;

  try {
    const res = await fetch(url, {
      cache: "no-store",
      ...init,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { res, json };
  } catch (err) {
    if (timedOut) {
      const timeoutErr = new Error("Request timed out. Please try again.");
      timeoutErr.name = "TimeoutError";
      timeoutErr.isTimeout = true;
      throw timeoutErr;
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (signal) {
      signal.removeEventListener("abort", onExternalAbort);
    }
  }
}

/**
 * Hook that manages an AbortController + monotonically increasing request ID
 * so stale responses never overwrite newer state and in-flight requests cancel on unmount.
 */
export function useLatestRequest() {
  const seqRef = useRef(0);
  const controllerRef = useRef(null);

  const abortCurrent = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
    }
  }, []);

  const beginRequest = useCallback(() => {
    abortCurrent();
    seqRef.current += 1;
    const controller = new AbortController();
    controllerRef.current = controller;
    return {
      requestId: seqRef.current,
      signal: controller.signal,
    };
  }, [abortCurrent]);

  const isCurrent = useCallback((requestId) => requestId === seqRef.current, []);

  useEffect(() => {
    return () => {
      abortCurrent();
    };
  }, [abortCurrent]);

  return { beginRequest, isCurrent, abortCurrent };
}

export function isAbortError(err) {
  return Boolean(
    err &&
      !err.isTimeout &&
      (err.name === "AbortError" || err.code === "ABORT_ERR")
  );
}
