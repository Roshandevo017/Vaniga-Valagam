"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const HIDDEN_PATH_PREFIXES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/customer/login",
  "/customer/register",
  "/customer/forgot-password",
  "/dataconnect-check",
];

function isChatbotSupportedPath(pathname) {
  const path = String(pathname || "/");
  if (HIDDEN_PATH_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    return false;
  }
  return (
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/dashboard" ||
    path.startsWith("/dashboard/") ||
    /^\/shop\/[^/]+/.test(path) ||
    path === "/storefront-host"
  );
}

const LazyFloatingAiChatbot = dynamic(
  () => import("./FloatingAiChatbot").then((m) => m.FloatingAiChatbot),
  { ssr: false }
);

/**
 * Lightweight route-aware loader so the chatbot bundle is never downloaded or
 * mounted on routes that do not support it (landing, auth, etc.).
 */
export function FloatingAiChatbotLoader() {
  const pathname = usePathname();
  if (!isChatbotSupportedPath(pathname)) {
    return null;
  }
  return <LazyFloatingAiChatbot />;
}
