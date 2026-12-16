"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown, Search } from "lucide-react";
import { DURATION, EASE } from "@/lib/motion/tokens";

const INITIAL_VISIBLE = 6;

const SWATCH_HEX = {
  black: "#18181b",
  white: "#fafaf9",
  silver: "#cbd5e1",
  grey: "#71717a",
  gray: "#71717a",
  gold: "#d4af37",
  champagne: "#b79b69",
  blue: "#2563eb",
  navy: "#1e3a8a",
  green: "#166534",
  emerald: "#124c3c",
  red: "#dc2626",
  burgundy: "#56343d",
  maroon: "#7f1d1d",
  pink: "#ec4899",
  blush: "#e8d8d2",
  beige: "#d6c7b2",
  brown: "#78350f",
  terracotta: "#b95e40",
  olive: "#657451",
  yellow: "#eab308",
  amber: "#e5a64b",
  purple: "#7c3aed",
};

function getColorSwatch(label) {
  const lower = String(label || "").trim().toLowerCase();
  if (/^#[0-9a-f]{3,6}$/i.test(lower)) return lower;
  for (const [k, hex] of Object.entries(SWATCH_HEX)) {
    if (lower.includes(k)) return hex;
  }
  return null;
}

export function FilterGroup({
  title,
  options = [],
  selectedValues = [],
  onToggle,
  defaultOpen = true,
  searchable = false,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  if (!options.length) return null;

  const q = search.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => String(o.label ?? o.value).toLowerCase().includes(q))
    : options;

  const visible = expanded || q ? filtered : filtered.slice(0, INITIAL_VISIBLE);
  const hasMore = !q && filtered.length > INITIAL_VISIBLE;

  return (
    <div className="py-3.5 first:pt-0 last:pb-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 py-1 text-left text-xs font-bold uppercase tracking-wider text-ink transition hover:text-primary"
      >
        <span>{title}</span>
        <ChevronDown
          className={`size-4 shrink-0 text-ink-muted transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : DURATION.tabs,
              ease: EASE.standard,
            }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 space-y-2">
              {(searchable || options.length > INITIAL_VISIBLE) && (
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-subtle"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={`Search ${title.toLowerCase()}`}
                    aria-label={`Search ${title}`}
                    className="h-8 w-full rounded-control border border-border bg-surface pr-2.5 pl-8 text-xs text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              )}

              <div className="space-y-1">
                {visible.map((opt) => {
                  const checked = selectedValues.includes(opt.value);
                  const swatchHex =
                    title.toLowerCase() === "color"
                      ? getColorSwatch(opt.label ?? opt.value)
                      : null;
                  return (
                    <label
                      key={opt.value}
                      className="flex min-h-[32px] cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs transition hover:bg-surface-muted/70"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggle(opt.value)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`grid size-4 shrink-0 place-items-center rounded-[4px] border transition duration-150 ${
                            checked
                              ? "border-primary bg-primary text-on-primary"
                              : "border-border-strong bg-surface"
                          }`}
                        >
                          {checked ? <Check className="size-3 stroke-[2.5]" /> : null}
                        </span>
                        {swatchHex ? (
                          <span
                            aria-hidden="true"
                            className="size-3.5 shrink-0 rounded-full border border-black/20"
                            style={{ backgroundColor: swatchHex }}
                          />
                        ) : null}
                        <span
                          className={`truncate ${
                            checked ? "font-semibold text-ink" : "text-ink-muted"
                          }`}
                        >
                          {opt.label ?? opt.value}
                        </span>
                      </span>
                      {opt.count !== undefined ? (
                        <span className="shrink-0 tabular-nums text-[11px] text-ink-subtle">
                          {opt.count}
                        </span>
                      ) : null}
                    </label>
                  );
                })}
                {!visible.length ? (
                  <p className="px-1.5 py-1 text-[11px] text-ink-subtle">
                    No matching options
                  </p>
                ) : null}
              </div>

              {hasMore ? (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="px-1.5 text-[11px] font-semibold text-primary hover:underline"
                >
                  {expanded
                    ? "Show less"
                    : `Show ${filtered.length - INITIAL_VISIBLE} more`}
                </button>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
