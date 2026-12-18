"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { countActiveFilters, EMPTY_FILTER_STATE } from "@/lib/shop/filters";
import { FilterGroup } from "./FilterGroup";

export function FilterPanelContent({
  filterState,
  onChange,
  facets,
  categories = [],
  branches = [],
  brandLabel = "Brand",
  currency = "INR",
}) {
  const [minDraft, setMinDraft] = useState(filterState.minPrice ?? "");
  const [maxDraft, setMaxDraft] = useState(filterState.maxPrice ?? "");
  const [priceOpen, setPriceOpen] = useState(true);
  const [ratingOpen, setRatingOpen] = useState(true);

  useEffect(() => {
    setMinDraft(filterState.minPrice ?? "");
    setMaxDraft(filterState.maxPrice ?? "");
  }, [filterState.minPrice, filterState.maxPrice]);

  // Debounce custom price input changes
  useEffect(() => {
    const timer = setTimeout(() => {
      if (
        String(minDraft) !== String(filterState.minPrice ?? "") ||
        String(maxDraft) !== String(filterState.maxPrice ?? "")
      ) {
        onChange({
          ...filterState,
          minPrice: minDraft,
          maxPrice: maxDraft,
        });
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minDraft, maxDraft]);

  const toggleMulti = (list, value) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const handleToggleBrand = (brand) => {
    onChange({
      ...filterState,
      brands: toggleMulti(filterState.brands || [], brand),
    });
  };

  const handleToggleAttribute = (attrKey, value) => {
    const current = filterState.attributes?.[attrKey] || [];
    const nextVals = toggleMulti(current, value);
    const nextAttrs = { ...(filterState.attributes || {}) };
    if (nextVals.length) {
      nextAttrs[attrKey] = nextVals;
    } else {
      delete nextAttrs[attrKey];
    }
    onChange({
      ...filterState,
      attributes: nextAttrs,
    });
  };

  return (
    <div className="divide-y divide-border">
      {/* Category */}
      {categories.length > 0 ? (
        <div className="py-3.5 first:pt-0">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink">
            Category
          </p>
          <select
            aria-label="Category"
            value={filterState.categoryId || ""}
            onChange={(e) =>
              onChange({
                ...filterState,
                categoryId: e.target.value,
                attributes: {},
              })
            }
            className="h-9 w-full rounded-control border border-border bg-surface px-2.5 text-xs font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.parentName ? `${c.parentName} / ${c.name}` : c.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {/* Branch Availability */}
      {branches.length > 1 ? (
        <div className="py-3.5 first:pt-0">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink">
            Available at Branch
          </p>
          <select
            aria-label="Available at Branch"
            value={filterState.branchId || ""}
            onChange={(e) =>
              onChange({
                ...filterState,
                branchId: e.target.value,
              })
            }
            className="h-9 w-full rounded-control border border-border bg-surface px-2.5 text-xs font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">All branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}{b.city ? ` (${b.city})` : ""}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {/* Brand */}
      <FilterGroup
        title={brandLabel}
        options={facets.brands || []}
        selectedValues={filterState.brands || []}
        onToggle={handleToggleBrand}
        searchable={(facets.brands || []).length > 6}
      />

      {/* Price */}
      <div className="py-3.5">
        <button
          type="button"
          onClick={() => setPriceOpen((p) => !p)}
          aria-expanded={priceOpen}
          className="flex w-full items-center justify-between gap-2 py-1 text-left text-xs font-bold uppercase tracking-wider text-ink transition hover:text-primary"
        >
          <span>Price ({currency})</span>
          <ChevronDown
            className={`size-4 shrink-0 text-ink-muted transition-transform duration-200 ${
              priceOpen ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>
        {priceOpen ? (
          <div className="mt-2.5 space-y-2.5">
            {facets.priceRange?.max > facets.priceRange?.min ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] tabular-nums text-ink-muted">
                  <span>{minDraft || facets.priceRange.min}</span>
                  <span>{maxDraft || facets.priceRange.max}</span>
                </div>
                <input
                  type="range"
                  aria-label="Minimum price slider"
                  min={facets.priceRange.min}
                  max={facets.priceRange.max}
                  value={
                    minDraft !== ""
                      ? Math.min(Number(minDraft), Number(maxDraft || facets.priceRange.max))
                      : facets.priceRange.min
                  }
                  onChange={(e) => setMinDraft(e.target.value)}
                  className="h-1.5 w-full cursor-pointer accent-primary"
                />
                <input
                  type="range"
                  aria-label="Maximum price slider"
                  min={facets.priceRange.min}
                  max={facets.priceRange.max}
                  value={
                    maxDraft !== ""
                      ? Math.max(Number(maxDraft), Number(minDraft || facets.priceRange.min))
                      : facets.priceRange.max
                  }
                  onChange={(e) => setMaxDraft(e.target.value)}
                  className="h-1.5 w-full cursor-pointer accent-primary"
                />
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                placeholder={facets.priceRange?.min ? `Min ${facets.priceRange.min}` : "Min"}
                aria-label="Minimum price"
                value={minDraft}
                onChange={(e) => setMinDraft(e.target.value)}
                className="h-9 w-full rounded-control border border-border bg-surface px-2.5 text-xs tabular-nums text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <input
                type="number"
                min="0"
                placeholder={facets.priceRange?.max ? `Max ${facets.priceRange.max}` : "Max"}
                aria-label="Maximum price"
                value={maxDraft}
                onChange={(e) => setMaxDraft(e.target.value)}
                className="h-9 w-full rounded-control border border-border bg-surface px-2.5 text-xs tabular-nums text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Category-Specific Dynamic Attribute Groups */}
      {(facets.attributeGroups || []).map((group) => (
        <FilterGroup
          key={group.key}
          title={group.label}
          options={group.options}
          selectedValues={filterState.attributes?.[group.key] || []}
          onToggle={(val) => handleToggleAttribute(group.key, val)}
          searchable={group.options.length > 6}
        />
      ))}

      {/* Customer Rating */}
      <div className="py-3.5">
        <button
          type="button"
          onClick={() => setRatingOpen((p) => !p)}
          aria-expanded={ratingOpen}
          className="flex w-full items-center justify-between gap-2 py-1 text-left text-xs font-bold uppercase tracking-wider text-ink transition hover:text-primary"
        >
          <span>Customer Rating</span>
          <ChevronDown
            className={`size-4 shrink-0 text-ink-muted transition-transform duration-200 ${
              ratingOpen ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>
        {ratingOpen ? (
          <div className="mt-2 space-y-1">
            {[
              { value: "", label: "All ratings" },
              { value: "4", label: "4★ & up" },
              { value: "3", label: "3★ & up" },
              { value: "2", label: "2★ & up" },
            ].map((r) => {
              const active = String(filterState.minRating || "") === r.value;
              return (
                <button
                  key={r.value || "all"}
                  type="button"
                  onClick={() => onChange({ ...filterState, minRating: r.value })}
                  className={`flex min-h-[30px] w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs transition ${
                    active
                      ? "bg-sage-soft/70 font-semibold text-ink"
                      : "text-ink-muted hover:bg-surface-muted/70"
                  }`}
                >
                  <span>{r.label}</span>
                  {active && r.value ? (
                    <Check className="size-3.5 text-primary" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Availability & Offers */}
      <div className="space-y-1.5 py-3.5 last:pb-0">
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink">
          Availability &amp; Offers
        </p>

        <label className="flex min-h-[32px] cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs transition hover:bg-surface-muted/70">
          <span className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={Boolean(filterState.inStockOnly)}
              onChange={(e) =>
                onChange({ ...filterState, inStockOnly: e.target.checked })
              }
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={`grid size-4 shrink-0 place-items-center rounded-[4px] border transition ${
                filterState.inStockOnly
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border-strong bg-surface"
              }`}
            >
              {filterState.inStockOnly ? <Check className="size-3 stroke-[2.5]" /> : null}
            </span>
            <span className={filterState.inStockOnly ? "font-semibold text-ink" : "text-ink-muted"}>
              In Stock only
            </span>
          </span>
          <span className="tabular-nums text-[11px] text-ink-subtle">
            {facets.inStockCount ?? 0}
          </span>
        </label>

        {facets.offerCount > 0 ? (
          <label className="flex min-h-[32px] cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs transition hover:bg-surface-muted/70">
            <span className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={Boolean(filterState.onOfferOnly)}
                onChange={(e) =>
                  onChange({ ...filterState, onOfferOnly: e.target.checked })
                }
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`grid size-4 shrink-0 place-items-center rounded-[4px] border transition ${
                  filterState.onOfferOnly
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-strong bg-surface"
                }`}
              >
                {filterState.onOfferOnly ? <Check className="size-3 stroke-[2.5]" /> : null}
              </span>
              <span className={filterState.onOfferOnly ? "font-semibold text-ink" : "text-ink-muted"}>
                On Offer / Discounted
              </span>
            </span>
            <span className="tabular-nums text-[11px] text-ink-subtle">
              {facets.offerCount}
            </span>
          </label>
        ) : null}

        {facets.newArrivalsCount > 0 ? (
          <label className="flex min-h-[32px] cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs transition hover:bg-surface-muted/70">
            <span className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={Boolean(filterState.newArrivalsOnly)}
                onChange={(e) =>
                  onChange({ ...filterState, newArrivalsOnly: e.target.checked })
                }
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`grid size-4 shrink-0 place-items-center rounded-[4px] border transition ${
                  filterState.newArrivalsOnly
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-strong bg-surface"
                }`}
              >
                {filterState.newArrivalsOnly ? <Check className="size-3 stroke-[2.5]" /> : null}
              </span>
              <span className={filterState.newArrivalsOnly ? "font-semibold text-ink" : "text-ink-muted"}>
                New Arrivals
              </span>
            </span>
            <span className="tabular-nums text-[11px] text-ink-subtle">
              {facets.newArrivalsCount}
            </span>
          </label>
        ) : null}

        {facets.bestsellersCount > 0 ? (
          <label className="flex min-h-[32px] cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs transition hover:bg-surface-muted/70">
            <span className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={Boolean(filterState.bestsellersOnly)}
                onChange={(e) =>
                  onChange({ ...filterState, bestsellersOnly: e.target.checked })
                }
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`grid size-4 shrink-0 place-items-center rounded-[4px] border transition ${
                  filterState.bestsellersOnly
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-strong bg-surface"
                }`}
              >
                {filterState.bestsellersOnly ? <Check className="size-3 stroke-[2.5]" /> : null}
              </span>
              <span className={filterState.bestsellersOnly ? "font-semibold text-ink" : "text-ink-muted"}>
                Best Sellers
              </span>
            </span>
            <span className="tabular-nums text-[11px] text-ink-subtle">
              {facets.bestsellersCount}
            </span>
          </label>
        ) : null}

        {facets.emiCount > 0 ? (
          <label className="flex min-h-[32px] cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs transition hover:bg-surface-muted/70">
            <span className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={Boolean(filterState.emiOnly)}
                onChange={(e) =>
                  onChange({ ...filterState, emiOnly: e.target.checked })
                }
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`grid size-4 shrink-0 place-items-center rounded-[4px] border transition ${
                  filterState.emiOnly
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-strong bg-surface"
                }`}
              >
                {filterState.emiOnly ? <Check className="size-3 stroke-[2.5]" /> : null}
              </span>
              <span className={filterState.emiOnly ? "font-semibold text-ink" : "text-ink-muted"}>
                EMI Eligible
              </span>
            </span>
            <span className="tabular-nums text-[11px] text-ink-subtle">
              {facets.emiCount}
            </span>
          </label>
        ) : null}
      </div>

      {/* Discount */}
      {facets.discountCounts?.[10] > 0 ? (
        <div className="space-y-1 py-3.5 last:pb-0">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink">
            Discount
          </p>
          {[
            { value: "", label: "All discounts" },
            { value: "10", label: "10% off or more", count: facets.discountCounts[10] },
            { value: "20", label: "20% off or more", count: facets.discountCounts[20] },
            { value: "30", label: "30% off or more", count: facets.discountCounts[30] },
            { value: "50", label: "50% off or more", count: facets.discountCounts[50] },
          ]
            .filter((d) => !d.value || d.count > 0)
            .map((d) => {
              const active = String(filterState.minDiscount || "") === d.value;
              return (
                <button
                  key={d.value || "all"}
                  type="button"
                  onClick={() => onChange({ ...filterState, minDiscount: d.value })}
                  className={`flex min-h-[30px] w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs transition ${
                    active
                      ? "bg-sage-soft/70 font-semibold text-ink"
                      : "text-ink-muted hover:bg-surface-muted/70"
                  }`}
                >
                  <span>{d.label}</span>
                  {d.count !== undefined ? (
                    <span className="tabular-nums text-[11px] text-ink-subtle">
                      {d.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
        </div>
      ) : null}
    </div>
  );
}

export function ProductFilterSidebar({
  filterState,
  onChange,
  onClearAll,
  facets,
  categories = [],
  branches = [],
  brandLabel = "Brand",
  currency = "INR",
}) {
  const activeCount = countActiveFilters(filterState);

  return (
    <aside
      aria-label="Product filters"
      className="hidden w-[264px] shrink-0 lg:block"
    >
      <div className="sticky top-24 rounded-2xl border border-border bg-surface p-4 shadow-card">
        <div className="mb-3 flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-sm font-bold text-ink">Filters</h3>
            {activeCount > 0 ? (
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                {activeCount}
              </span>
            ) : null}
          </div>
          {activeCount > 0 ? (
            <button
              type="button"
              onClick={onClearAll || (() => onChange({ ...EMPTY_FILTER_STATE }))}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Clear All
            </button>
          ) : null}
        </div>

        <FilterPanelContent
          filterState={filterState}
          onChange={onChange}
          facets={facets}
          categories={categories}
          branches={branches}
          brandLabel={brandLabel}
          currency={currency}
        />
      </div>
    </aside>
  );
}
