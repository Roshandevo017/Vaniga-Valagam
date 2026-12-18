"use client";

import { useEffect, useMemo, useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import {
  countActiveFilters,
  EMPTY_FILTER_STATE,
  filterProducts,
} from "@/lib/shop/filters";
import { FilterPanelContent } from "./ProductFilterSidebar";

export function MobileFilterDrawer({
  open,
  onClose,
  filterState,
  onApply,
  facets,
  categories = [],
  branches = [],
  brandLabel = "Brand",
  allProducts = [],
  ratingsMap = null,
  query = "",
  currency = "INR",
}) {
  const [draft, setDraft] = useState(filterState);

  useEffect(() => {
    if (open) {
      setDraft(filterState);
    }
  }, [open, filterState]);

  const draftResultsCount = useMemo(
    () =>
      filterProducts(allProducts, draft, {
        categories,
        ratingsMap,
        query,
      }).length,
    [allProducts, draft, categories, ratingsMap, query]
  );

  const activeDraftCount = countActiveFilters(draft);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Filters"
      subtitle={
        activeDraftCount > 0
          ? `${activeDraftCount} active filter${activeDraftCount === 1 ? "" : "s"}`
          : "Refine products by specifications"
      }
      size="md"
      resetKey={open ? "open" : "closed"}
      footer={
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDraft({ ...EMPTY_FILTER_STATE, sort: draft.sort })}
            disabled={activeDraftCount === 0}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-control border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition hover:bg-surface-muted disabled:opacity-50"
          >
            Clear All
          </button>
          <button
            type="button"
            onClick={() => {
              onApply?.(draft);
              onClose?.();
            }}
            className="inline-flex min-h-[42px] flex-[1.6] items-center justify-center rounded-control bg-primary px-5 py-2 text-sm font-semibold text-on-primary shadow-card transition hover:bg-primary-hover active:scale-[0.98]"
          >
            Apply Filters ({draftResultsCount})
          </button>
        </div>
      }
    >
      <FilterPanelContent
        filterState={draft}
        onChange={setDraft}
        facets={facets}
        categories={categories}
        branches={branches}
        brandLabel={brandLabel}
        currency={currency}
      />
    </Drawer>
  );
}
