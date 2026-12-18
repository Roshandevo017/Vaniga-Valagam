"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { ATTRIBUTE_LABELS } from "@/lib/shop/filters";
import { DURATION, EASE } from "@/lib/motion/tokens";

export function SelectedFilterChips({
  filterState,
  categories = [],
  branches = [],
  query = "",
  onClearQuery,
  onChange,
  onClearAll,
}) {
  const prefersReducedMotion = useReducedMotion();
  const chips = [];

  if (query) {
    chips.push({
      key: "query",
      label: `Search: "${query}"`,
      onRemove: () => onClearQuery?.(),
    });
  }

  if (filterState.categoryId) {
    const cat = categories.find((c) => c.id === filterState.categoryId);
    if (cat) {
      chips.push({
        key: "categoryId",
        label: cat.name,
        onRemove: () =>
          onChange({ ...filterState, categoryId: "", attributes: {} }),
      });
    }
  }

  if (filterState.branchId) {
    const br = branches.find((b) => b.id === filterState.branchId);
    if (br) {
      chips.push({
        key: "branchId",
        label: `Branch: ${br.name}`,
        onRemove: () => onChange({ ...filterState, branchId: "" }),
      });
    }
  }

  for (const brand of filterState.brands || []) {
    chips.push({
      key: `brand:${brand}`,
      label: brand,
      onRemove: () =>
        onChange({
          ...filterState,
          brands: filterState.brands.filter((b) => b !== brand),
        }),
    });
  }

  if (filterState.minPrice !== "" && filterState.minPrice !== null) {
    chips.push({
      key: "minPrice",
      label: `Min ${filterState.minPrice}`,
      onRemove: () => onChange({ ...filterState, minPrice: "" }),
    });
  }

  if (filterState.maxPrice !== "" && filterState.maxPrice !== null) {
    chips.push({
      key: "maxPrice",
      label: `Max ${filterState.maxPrice}`,
      onRemove: () => onChange({ ...filterState, maxPrice: "" }),
    });
  }

  if (filterState.minRating) {
    chips.push({
      key: "minRating",
      label: `${filterState.minRating}★ & up`,
      onRemove: () => onChange({ ...filterState, minRating: "" }),
    });
  }

  if (filterState.inStockOnly) {
    chips.push({
      key: "inStockOnly",
      label: "In Stock",
      onRemove: () => onChange({ ...filterState, inStockOnly: false }),
    });
  }

  if (filterState.onOfferOnly) {
    chips.push({
      key: "onOfferOnly",
      label: "On Offer",
      onRemove: () => onChange({ ...filterState, onOfferOnly: false }),
    });
  }

  if (filterState.minDiscount) {
    chips.push({
      key: "minDiscount",
      label: `${filterState.minDiscount}%+ off`,
      onRemove: () => onChange({ ...filterState, minDiscount: "" }),
    });
  }

  if (filterState.newArrivalsOnly) {
    chips.push({
      key: "newArrivalsOnly",
      label: "New Arrivals",
      onRemove: () => onChange({ ...filterState, newArrivalsOnly: false }),
    });
  }

  if (filterState.bestsellersOnly) {
    chips.push({
      key: "bestsellersOnly",
      label: "Best Sellers",
      onRemove: () => onChange({ ...filterState, bestsellersOnly: false }),
    });
  }

  if (filterState.emiOnly) {
    chips.push({
      key: "emiOnly",
      label: "EMI Eligible",
      onRemove: () => onChange({ ...filterState, emiOnly: false }),
    });
  }

  for (const [attrKey, values] of Object.entries(filterState.attributes || {})) {
    const attrLabel = ATTRIBUTE_LABELS[attrKey] || attrKey;
    for (const val of values || []) {
      chips.push({
        key: `attr:${attrKey}:${val}`,
        label: `${attrLabel}: ${val}`,
        onRemove: () => {
          const nextVals = (filterState.attributes?.[attrKey] || []).filter(
            (v) => v !== val
          );
          const nextAttrs = { ...(filterState.attributes || {}) };
          if (nextVals.length) nextAttrs[attrKey] = nextVals;
          else delete nextAttrs[attrKey];
          onChange({ ...filterState, attributes: nextAttrs });
        },
      });
    }
  }

  if (!chips.length) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <AnimatePresence initial={false}>
        {chips.map((chip) => (
          <motion.button
            key={chip.key}
            type="button"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.94 }}
            transition={{
              duration: prefersReducedMotion ? 0 : DURATION.icon,
              ease: EASE.standard,
            }}
            onClick={chip.onRemove}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-sage-soft/75 px-3 py-1 text-xs font-medium text-ink transition hover:border-primary/45 hover:bg-sage-soft"
          >
            <span>{chip.label}</span>
            <X className="size-3 text-ink-muted" aria-hidden="true" />
          </motion.button>
        ))}
      </AnimatePresence>

      <button
        type="button"
        onClick={onClearAll}
        className="px-2 py-1 text-xs font-semibold text-primary hover:underline"
      >
        Clear All
      </button>
    </div>
  );
}
