"use client";

import { useId } from "react";
import { motion } from "framer-motion";
import { DURATION, EASE } from "@/lib/motion/tokens";

export function Tabs({
  items = [],
  value,
  onChange,
  ariaLabel = "Section tabs",
  className = "",
}) {
  const groupId = useId();
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-border bg-porcelain p-1 ${className}`}
    >
      {items.map((item) => {
        const selected = item.value === value;
        const Icon = item.icon;
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            className={`relative inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              selected ? "text-on-primary" : "text-ink-muted hover:text-ink"
            }`}
          >
            {selected ? (
              <motion.span
                layoutId={`vv-tab-pill-${groupId}`}
                transition={{ duration: DURATION.tabs, ease: EASE.standard }}
                className="absolute inset-0 rounded-lg bg-primary shadow-xs"
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {Icon ? <Icon className="size-3.5" aria-hidden="true" /> : null}
              <span>{item.label}</span>
              {item.count !== undefined ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-surface-muted text-ink-muted"
                  }`}
                >
                  {item.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
