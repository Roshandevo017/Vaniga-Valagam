"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useFlash } from "@/components/providers/FlashNotificationProvider";

const SESSION_REFRESH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const AUTH_EXEMPT_API_PATHS = [
  "/api/v1/auth/login",
  "/api/v1/auth/register",
  "/api/v1/auth/forgot-password",
  "/api/v1/auth/reset-password",
  "/api/v1/auth/logout",
  "/api/v1/customer-auth/",
  "/api/v1/public/",
  "/api/v1/ai/chat",
];

const AuthContext = createContext({
  session: null,
  isRefreshing: false,
  refreshSession: async () => null,
  syncSession: () => {},
  clearSession: () => {},
});

function isProtectedApiRequest(input) {
  try {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof Request
        ? input.url
        : String(input || "");
    const url = new URL(rawUrl, window.location.origin);
    if (url.origin !== window.location.origin) return false;
    if (!url.pathname.startsWith("/api/v1/")) return false;
    return !AUTH_EXEMPT_API_PATHS.some((p) => url.pathname.startsWith(p));
  } catch {
    return false;
  }
}

export function AuthProvider({ children }) {
  const router = useRouter();
  const flash = useFlash();
  const [session, setSession] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const inFlightRefreshRef = useRef(null);
  const lastRefreshAtRef = useRef(0);
  const redirectingRef = useRef(false);
  const hasAuthenticatedSession = Boolean(session?.user);

  const clearSessionAndRedirect = useCallback(
    (reason = "session_expired") => {
      setSession(null);
      lastRefreshAtRef.current = 0;
      if (redirectingRef.current) return;
      if (typeof window !== "undefined") {
        const currentPath = window.location.pathname;
        if (currentPath.startsWith("/login") || currentPath.startsWith("/register")) {
          return;
        }
      }
      redirectingRef.current = true;
      router.replace(`/login?reason=${encodeURIComponent(reason)}`);
    },
    [router]
  );

  const clearSession = useCallback(() => {
    setSession(null);
    lastRefreshAtRef.current = 0;
  }, []);

  const syncSession = useCallback((nextSession) => {
    if (!nextSession || !nextSession.user) {
      setSession(null);
      return;
    }
    redirectingRef.current = false;
    lastRefreshAtRef.current = Date.now();
    setSession(nextSession);
  }, []);

  const refreshSession = useCallback(async () => {
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }

    const promise = (async () => {
      setIsRefreshing(true);
      try {
        const res = await fetch("/api/v1/auth/session", { cache: "no-store" });
        if (res.status === 401) {
          clearSessionAndRedirect("session_expired");
          return null;
        }
        const json = await res.json().catch(() => null);
        if (res.status === 403) {
          flash.error(
            json?.error?.message || "You do not have permission to perform this action.",
            { title: "Permission Denied" }
          );
          return null;
        }
        if (res.ok && json?.success && json.data?.user) {
          redirectingRef.current = false;
          lastRefreshAtRef.current = Date.now();
          setSession((prev) => ({
            ...(prev || {}),
            authenticated: true,
            ...json.data,
          }));
          return json.data;
        }
        return null;
      } catch {
        // Ignore transient offline errors
        return null;
      } finally {
        setIsRefreshing(false);
        inFlightRefreshRef.current = null;
      }
    })();

    inFlightRefreshRef.current = promise;
    return promise;
  }, [clearSessionAndRedirect, flash]);

  // Global API response guard when a user session is active:
  // - 401: clear local session state and redirect to /login
  // - 403: retain authenticated session and show permission-denied toast
  useEffect(() => {
    if (typeof window === "undefined" || !hasAuthenticatedSession) return;

    const originalFetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      if (isProtectedApiRequest(args[0])) {
        if (response.status === 401) {
          clearSessionAndRedirect("session_expired");
        } else if (response.status === 403) {
          const payload = await response
            .clone()
            .json()
            .catch(() => null);
          flash.error(
            payload?.error?.message || "You do not have permission to perform this action.",
            { title: "Permission Denied" }
          );
        }
      }
      return response;
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, [hasAuthenticatedSession, clearSessionAndRedirect, flash]);

  // Background 5-minute session refresh; pauses automatically when tab is hidden
  useEffect(() => {
    if (typeof document === "undefined" || !hasAuthenticatedSession) return;

    const intervalId = window.setInterval(() => {
      if (document.hidden) return;
      refreshSession();
    }, SESSION_REFRESH_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.hidden) return;
      const elapsed = Date.now() - lastRefreshAtRef.current;
      if (elapsed >= SESSION_REFRESH_INTERVAL_MS) {
        refreshSession();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [hasAuthenticatedSession, refreshSession]);

  const value = useMemo(
    () => ({
      session,
      isRefreshing,
      refreshSession,
      syncSession,
      clearSession,
    }),
    [session, isRefreshing, refreshSession, syncSession, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
