"use client";

import { useFlash } from "@/components/providers/FlashNotificationProvider";

/**
 * Slim 3px red error indicator line positioned directly beneath the top navigation/header.
 * Uses absolute positioning so it never shifts or pushes down page content.
 */
export function ErrorIndicatorLine({ active: forcedActive = false, className = "" }) {
  const { hasActiveError } = useFlash();
  const visible = Boolean(forcedActive || hasActiveError);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[3px] overflow-hidden ${className}`}
    >
      <div className="h-full w-full bg-gradient-to-r from-red-500 via-coral-500 to-red-600 animate-pulse motion-reduce:animate-none" />
    </div>
  );
}
