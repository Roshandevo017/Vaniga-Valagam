"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { STORE_TYPE_ATTRIBUTE_DEFINITIONS as FIELD_DEFS } from "@/lib/shop/store-types";

export const INDUSTRY_FILTER_PRIORITY = {
  mobile_electronics: [
    "brand",
    "ram",
    "storage",
    "processor",
    "processorModel",
    "processorBrand",
    "displaySize",
    "screenSize",
    "displayType",
    "rearCamera",
    "frontCamera",
    "batteryCapacity",
    "is5G",
    "network",
    "connectivity",
    "color",
    "os",
    "category",
  ],
  pharmacy_medical: [
    "category",
    "medicineCategory",
    "manufacturer",
    "brand",
    "strength",
    "dosageForm",
    "packSize",
    "prescriptionRequired",
    "ageGroup",
  ],
  grocery_supermarket: [
    "category",
    "brand",
    "packWeight",
    "weight",
    "quantity",
    "packSize",
    "dietaryType",
    "organic",
    "storageType",
  ],
  fashion_clothing: [
    "size",
    "color",
    "brand",
    "fabric",
    "gender",
    "category",
    "fit",
    "occasion",
    "pattern",
  ],
  footwear: [
    "shoeSize",
    "size",
    "brand",
    "category",
    "footwearType",
    "color",
    "gender",
    "soleMaterial",
    "closureType",
  ],
  beauty_cosmetics: [
    "brand",
    "skinType",
    "hairType",
    "category",
    "ingredients",
    "finish",
    "shade",
    "spf",
    "crueltyFree",
  ],
  furniture_appliances: [
    "category",
    "material",
    "dimensions",
    "brand",
    "roomType",
    "capacity",
    "energyRating",
    "color",
  ],
  hardware_electricals: [
    "category",
    "brand",
    "material",
    "voltage",
    "wattage",
    "ampereRating",
    "ipRating",
    "grade",
    "application",
  ],
  jewellery: [
    "category",
    "metalType",
    "purity",
    "brand",
    "stoneType",
    "certification",
    "occasion",
    "gender",
  ],
  general_retail: [
    "category",
    "brand",
    "color",
    "size",
    "material",
  ],
};

const LABEL_OVERRIDES = {
  brand: "Brand",
  category: "Category",
  quantity: "Quantity",
  weight: "Weight",
  packWeight: "Weight / Pack",
  processorModel: "Processor",
  is5G: "5G Support",
  network: "Network / 5G",
  dosageForm: "Product Form",
  dietaryType: "Dietary Type",
  organic: "Organic",
  footwearType: "Footwear Type",
  ingredients: "Key Ingredients",
  shoeSize: "Size",
};

export function getFilterLabel(key) {
  return LABEL_OVERRIDES[key] || FIELD_DEFS[key]?.label || key;
}

export function normalizeFilterArray(val) {
  if (Array.isArray(val)) return val.filter(Boolean);
  if (typeof val === "string" && val.trim()) return [val.trim()];
  return [];
}

export function countActiveFilters(filters = {}) {
  let total = 0;
  for (const [key, val] of Object.entries(filters)) {
    if (key === "min" || key === "max" || key === "stock" || key === "edit") {
      if (val !== undefined && val !== null && String(val).trim() !== "") total += 1;
    } else {
      total += normalizeFilterArray(val).length;
    }
  }
  return total;
}

function FilterGroupAccordion({ id, title, count = 0, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="vv-fg" data-open={open ? "true" : "false"}>
      <button
        type="button"
        className="vv-fg-head"
        aria-expanded={open}
        aria-controls={`fg-${id}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="vv-fg-title">
          {title}
          {count > 0 ? <span className="vv-fg-badge">{count}</span> : null}
        </span>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`vv-fg-chevron ${open ? "rotated" : ""}`}
        />
      </button>
      {open ? (
        <div id={`fg-${id}`} className="vv-fg-body">
          {children}
        </div>
      ) : null}
    </div>
  );
}

function FilterControlsBody({
  storeType,
  options,
  filters,
  onToggleMulti,
  onSetSingle,
  coords,
  currencySymbol = "₹",
  onReset,
  activeCount,
  showClearTop = true,
}) {
  const priorityList = INDUSTRY_FILTER_PRIORITY[storeType] || INDUSTRY_FILTER_PRIORITY.general_retail;

  const attributeGroups = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const key of priorityList) {
      if (seen.has(key)) continue;
      seen.add(key);
      const vals = options[key];
      if (Array.isArray(vals) && vals.length > 0) {
        list.push({ key, label: getFilterLabel(key), values: vals });
      }
    }
    return list;
  }, [priorityList, options]);

  const stockCount = filters.stock ? 1 : 0;
  const priceCount = (filters.min ? 1 : 0) + (filters.max ? 1 : 0);

  return (
    <div className="vv-filter-body">
      {showClearTop ? (
        <div className="vv-filter-toprow">
          <span className="vv-filter-heading">
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Filters</span>
            {activeCount > 0 ? <span className="vv-filter-total">{activeCount}</span> : null}
          </span>
          {activeCount > 0 ? (
            <button type="button" className="vv-filter-clear" onClick={onReset}>
              <RotateCcw size={13} aria-hidden="true" />
              <span>Clear All</span>
            </button>
          ) : null}
        </div>
      ) : null}

      <FilterGroupAccordion
        id="availability"
        title="Availability"
        count={stockCount}
        defaultOpen
      >
        <div className="vv-fg-radios">
          {[
            { value: "", label: "All products" },
            { value: "any", label: "In stock at a branch" },
            ...(coords
              ? [5, 10, 25, 50].map((km) => ({
                  value: String(km),
                  label: `Within ${km} km straight-line`,
                }))
              : []),
          ].map((opt) => (
            <label key={opt.value || "all"} className="vv-fg-check">
              <input
                type="radio"
                name={`stock-${showClearTop ? "desktop" : "mobile"}`}
                checked={(filters.stock || "") === opt.value}
                onChange={() => onSetSingle("stock", opt.value)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </FilterGroupAccordion>

      <FilterGroupAccordion
        id="price"
        title={`Price (${currencySymbol})`}
        count={priceCount}
        defaultOpen
      >
        <div className="vv-fg-price">
          <label>
            <span>Min</span>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={filters.min || ""}
              onChange={(e) => onSetSingle("min", e.target.value)}
            />
          </label>
          <span className="vv-fg-dash" aria-hidden="true">
            –
          </span>
          <label>
            <span>Max</span>
            <input
              type="number"
              min="0"
              placeholder="Any"
              value={filters.max || ""}
              onChange={(e) => onSetSingle("max", e.target.value)}
            />
          </label>
        </div>
      </FilterGroupAccordion>

      {attributeGroups.map((group, idx) => {
        const selected = normalizeFilterArray(filters[group.key]);
        return (
          <FilterGroupAccordion
            key={group.key}
            id={group.key}
            title={group.label}
            count={selected.length}
            defaultOpen={idx < 3 || selected.length > 0}
          >
            <div className="vv-fg-options">
              {group.values.map((val) => {
                const isChecked = selected.includes(val);
                return (
                  <label key={val} className="vv-fg-check">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleMulti(group.key, val)}
                    />
                    <span>{val}</span>
                  </label>
                );
              })}
            </div>
          </FilterGroupAccordion>
        );
      })}
    </div>
  );
}

/**
 * Industry-specific storefront filter sidebar (desktop) + slide-over drawer (mobile).
 */
export default function FilterSidebar({
  storeType,
  options,
  filters,
  onChangeFilters,
  onReset,
  coords,
  currency = "INR",
  mobileOpen,
  onCloseMobile,
  accountLinks,
}) {
  const [draftFilters, setDraftFilters] = useState(filters);

  useEffect(() => {
    if (mobileOpen) {
      setDraftFilters(filters);
    }
  }, [mobileOpen, filters]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const currencySymbol = currency === "INR" ? "₹" : currency;
  const draftCount = countActiveFilters(draftFilters);

  const toggleInState = (setter, key, val) => {
    setter((prev) => {
      const current = normalizeFilterArray(prev[key]);
      const exists = current.includes(val);
      const next = exists ? current.filter((x) => x !== val) : [...current, val];
      return { ...prev, [key]: next };
    });
  };

  const setSingleInState = (setter, key, val) => {
    setter((prev) => ({ ...prev, [key]: val }));
  };

  const activeCount = countActiveFilters(filters);

  return (
    <>
      <aside className="vv-filter-sidebar" aria-label="Filter products">
        <FilterControlsBody
          storeType={storeType}
          options={options}
          filters={filters}
          onToggleMulti={(key, val) => onChangeFilters((prev) => {
            const current = normalizeFilterArray(prev[key]);
            const exists = current.includes(val);
            const next = exists ? current.filter((x) => x !== val) : [...current, val];
            return { ...prev, [key]: next };
          })}
          onSetSingle={(key, val) =>
            onChangeFilters((prev) => ({ ...prev, [key]: val }))
          }
          coords={coords}
          currencySymbol={currencySymbol}
          onReset={onReset}
          activeCount={activeCount}
        />
      </aside>

      {mobileOpen ? (
        <div
          className="vv-mobile-filter-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <div
            className="vv-mobile-filter-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Filter products"
          >
            <div className="vv-mobile-filter-header">
              <div className="vv-mobile-filter-title">
                <SlidersHorizontal size={17} aria-hidden="true" />
                <strong>Filters</strong>
                {draftCount > 0 ? (
                  <span className="vv-filter-total">{draftCount}</span>
                ) : null}
              </div>
              <button
                type="button"
                className="vv-mobile-filter-close"
                autoFocus
                aria-label="Close filters"
                onClick={onCloseMobile}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="vv-mobile-filter-scroll">
              {accountLinks}
              <FilterControlsBody
                storeType={storeType}
                options={options}
                filters={draftFilters}
                onToggleMulti={(key, val) => toggleInState(setDraftFilters, key, val)}
                onSetSingle={(key, val) => setSingleInState(setDraftFilters, key, val)}
                coords={coords}
                currencySymbol={currencySymbol}
                onReset={() => setDraftFilters({})}
                activeCount={draftCount}
                showClearTop={false}
              />
            </div>

            <div className="vv-mobile-filter-footer">
              <button
                type="button"
                className="vv-mobile-filter-clear"
                onClick={() => {
                  setDraftFilters({});
                  onReset();
                  onCloseMobile();
                }}
              >
                Clear All
              </button>
              <button
                type="button"
                className="vv-mobile-filter-apply"
                onClick={() => {
                  onChangeFilters(() => draftFilters);
                  onCloseMobile();
                }}
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
