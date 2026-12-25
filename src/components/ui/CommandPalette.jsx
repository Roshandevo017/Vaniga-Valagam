"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Command, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { DURATION, EASE } from "@/lib/motion/tokens";

export function CommandPalette({ open, onClose, groups = [] }) {
  const router = useRouter();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const flatItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];
    for (const group of groups) {
      for (const item of group.items || []) {
        if (
          !q ||
          item.label.toLowerCase().includes(q) ||
          (item.href === "/dashboard/workspace" && "staff workspace".includes(q)) ||
          group.title.toLowerCase().includes(q) ||
          item.href.toLowerCase().includes(q)
        ) {
          list.push({ ...item, groupTitle: group.title });
        }
      }
    }
    return list;
  }, [groups, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIdx(0);
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (flatItems.length ? (i + 1) % flatItems.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) =>
          flatItems.length ? (i - 1 + flatItems.length) % flatItems.length : 0
        );
      } else if (e.key === "Enter" && flatItems[activeIdx]) {
        e.preventDefault();
        onClose();
        router.push(flatItems[activeIdx].href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, flatItems, activeIdx, onClose, router]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION.dropdown, ease: EASE.standard }}
            className="fixed inset-0 bg-[#0C2922]/45 backdrop-blur-xs"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={{ duration: DURATION.modal, ease: EASE.entrance }}
            className="vv-glass-porcelain relative z-10 w-full max-w-[640px] overflow-hidden rounded-[20px]"
          >
            <div className="flex items-center gap-3 border-b border-border/80 px-4 py-3.5">
              <Search className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to module, workspace, or ledger..."
                aria-label="Search authorized routes"
                className="w-full border-0 bg-transparent p-0 text-sm text-ink placeholder:text-ink-subtle focus:shadow-none focus:outline-none"
              />
              <kbd className="hidden rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted sm:inline-block">
                ESC
              </kbd>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close command palette"
                className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto overscroll-contain p-2">
              {flatItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-ink-muted">
                  No matching authorized workspace destinations.
                </div>
              ) : (
                <div className="space-y-1">
                  {flatItems.map((item, idx) => {
                    const selected = idx === activeIdx;
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          onClose();
                          router.push(item.href);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                          selected
                            ? "bg-primary text-on-primary"
                            : "text-ink hover:bg-surface-muted"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{item.label}</div>
                          <div
                            className={`truncate text-[11px] ${
                              selected ? "text-white/80" : "text-ink-muted"
                            }`}
                          >
                            {item.groupTitle} · {item.href}
                          </div>
                        </div>
                        <ArrowRight
                          className={`size-4 shrink-0 ${
                            selected ? "text-[#CBE88B]" : "text-ink-subtle"
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border/80 bg-surface-muted/50 px-4 py-2 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Command className="size-3" aria-hidden="true" />
                Role-scoped destinations only
              </span>
              <span>↑↓ Navigate · ↵ Open</span>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
