"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  ExternalLink,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  Store,
} from "lucide-react";
import {
  buildDirectionsUrl,
  isValidCoordinates,
  readCachedLocation,
  sortBranchesWithDistance,
  writeCachedLocation,
} from "@/lib/shop/location";
import { ReserveAtStorePanel } from "./ReserveAtStorePanel";

const LazyBranchMap = dynamic(() => import("./BranchMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[240px] place-items-center rounded-xl border border-border bg-surface-muted text-xs text-ink-muted">
      Loading interactive map...
    </div>
  ),
});

function getAvailabilityBadge(entry, stockVisibility) {
  if (!entry) return null;
  if (entry.status === "NOT_STOCKED") {
    return {
      label: "Not Available at Branch",
      cls: "border-border bg-surface-muted text-ink-muted",
    };
  }
  if (!entry.inStock) {
    return {
      label: "Out of Stock",
      cls: "border-rose-200 bg-rose-50 text-rose-700",
    };
  }
  if (entry.isLowStock && stockVisibility) {
    return {
      label:
        entry.availableStock !== null && entry.availableStock !== undefined
          ? `Low Stock (${entry.availableStock} left)`
          : "Low Stock",
      cls: "border-amber-200 bg-amber-50 text-amber-800",
    };
  }
  return {
    label:
      stockVisibility && entry.availableStock !== null && entry.availableStock !== undefined
        ? `In Stock (${entry.availableStock})`
        : "In Stock",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
  };
}

export function BranchAvailabilitySection({
  title = "Branch Availability & Store Locator",
  branches = [],
  product = null,
  businessSlug = null,
  activeBranchId = null,
  mainBranchId = null,
  stockVisibility = false,
  showMapByDefault = false,
  allowManualBranchSwitch = true,
  onSelectBranch = null,
}) {
  const [userCoords, setUserCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [geoNote, setGeoNote] = useState("");
  const [showMap, setShowMap] = useState(showMapByDefault);
  const [selectedMapBranchId, setSelectedMapBranchId] = useState(activeBranchId);

  useEffect(() => {
    const cached = readCachedLocation();
    if (cached && isValidCoordinates(cached.lat, cached.lng)) {
      setUserCoords({ lat: cached.lat, lng: cached.lng });
    }
  }, []);

  useEffect(() => {
    setSelectedMapBranchId(activeBranchId);
  }, [activeBranchId]);

  const requestLocation = useCallback(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGeoNote("Geolocation is not supported by your browser. Showing all branches below.");
      return;
    }
    setLocating(true);
    setGeoNote("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = pos.coords?.latitude;
        const lng = pos.coords?.longitude;
        if (!isValidCoordinates(lat, lng)) {
          setGeoNote("Could not determine valid coordinates. Showing all branches.");
          return;
        }
        setUserCoords({ lat, lng });
        writeCachedLocation({
          lat,
          lng,
          accuracy: pos.coords?.accuracy ?? null,
          timestamp: pos.timestamp || Date.now(),
        });
      },
      () => {
        setLocating(false);
        setGeoNote("Location access was declined. You can still browse all branch addresses and stock.");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }, []);

  const availabilityByBranchId = useMemo(() => {
    const map = new Map();
    if (Array.isArray(product?.branchAvailability)) {
      for (const item of product.branchAvailability) {
        map.set(item.branchId, item);
      }
    }
    return map;
  }, [product?.branchAvailability]);

  const enrichedBranches = useMemo(() => {
    const { branches: sorted } = sortBranchesWithDistance(branches, userCoords, mainBranchId);
    return sorted.map((b) => {
      const avail = availabilityByBranchId.get(b.id) || null;
      const badge = getAvailabilityBadge(avail, stockVisibility);
      return {
        ...b,
        availability: avail,
        inStock: avail ? avail.inStock : undefined,
        availabilityLabel: badge ? badge.label : undefined,
        badge,
      };
    });
  }, [branches, userCoords, mainBranchId, availabilityByBranchId, stockVisibility]);

  const unplottedBranches = useMemo(
    () => enrichedBranches.filter((b) => !isValidCoordinates(b.coordinates?.lat, b.coordinates?.lng)),
    [enrichedBranches]
  );

  const hasMappableBranch = useMemo(
    () => enrichedBranches.some((b) => isValidCoordinates(b.coordinates?.lat, b.coordinates?.lng)),
    [enrichedBranches]
  );

  const selectedBranchDetail = useMemo(
    () => enrichedBranches.find((b) => b.id === selectedMapBranchId) || null,
    [enrichedBranches, selectedMapBranchId]
  );

  if (!enrichedBranches.length) return null;

  const inStockCount = product
    ? enrichedBranches.filter((b) => b.availability?.inStock).length
    : null;

  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-border bg-surface p-4 sm:p-5 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <Store className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-ink">{title}</h2>
            {product && inStockCount !== null ? (
              <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                In stock at {inStockCount} of {enrichedBranches.length}{" "}
                {enrichedBranches.length === 1 ? "branch" : "branches"}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">
            {userCoords
              ? "Sorted by straight-line distance from your location."
              : "Share your location to sort branches by distance in kilometres."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={requestLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Navigation className="size-3.5" aria-hidden="true" />
            )}
            <span>{userCoords ? "Refresh distance" : "Use my location"}</span>
          </button>

          {hasMappableBranch ? (
            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              aria-pressed={showMap}
              className={`inline-flex items-center gap-1.5 rounded-control border px-3 py-1.5 text-xs font-semibold transition ${
                showMap
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-surface text-ink hover:border-primary"
              }`}
            >
              <MapIcon className="size-3.5" aria-hidden="true" />
              <span>{showMap ? "Hide map" : "View on map"}</span>
            </button>
          ) : null}
        </div>
      </div>

      {geoNote ? (
        <p className="mt-2.5 rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs text-ink-muted">
          {geoNote}
        </p>
      ) : null}

      {showMap && hasMappableBranch ? (
        <div className="mt-4 space-y-2.5">
          <LazyBranchMap
            branches={enrichedBranches}
            selectedBranchId={selectedMapBranchId}
            userCoords={userCoords}
            onSelectBranch={(id) => setSelectedMapBranchId(id)}
          />
          {showMap && unplottedBranches.length > 0 ? (
            <div
              role="status"
              className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-950"
            >
              <strong>{unplottedBranches.length}</strong>{" "}
              {unplottedBranches.length === 1 ? "branch is" : "branches are"} missing map coordinates (
              {unplottedBranches.map((b) => b.name).join(", ")}) and{" "}
              {unplottedBranches.length === 1 ? "is" : "are"} listed below with address &amp; directions.
            </div>
          ) : null}

          {selectedBranchDetail ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <strong className="text-ink">{selectedBranchDetail.name}</strong>
                {selectedBranchDetail.distanceLabel ? (
                  <span className="ml-2 text-ink-muted">
                    ({selectedBranchDetail.distanceLabel})
                  </span>
                ) : null}
                <p className="truncate text-ink-muted">
                  {[
                    selectedBranchDetail.addressLine1,
                    selectedBranchDetail.city,
                    selectedBranchDetail.state,
                    selectedBranchDetail.postalCode,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
              {selectedBranchDetail.badge ? (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${selectedBranchDetail.badge.cls}`}
                >
                  {selectedBranchDetail.badge.label}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {enrichedBranches.map((branch) => {
          const isCurrent = branch.id === activeBranchId;
          const directionsUrl = buildDirectionsUrl(branch);
          const fullAddress = [
            branch.addressLine1,
            branch.city,
            branch.state,
            branch.postalCode,
          ]
            .filter(Boolean)
            .join(", ");

          return (
            <div
              key={branch.id}
              className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                isCurrent
                  ? "border-primary bg-primary/[0.03]"
                  : "border-border bg-surface hover:border-border-strong"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-bold text-ink">{branch.name}</h3>
                      {isCurrent ? (
                        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                          Selected
                        </span>
                      ) : null}
                      {branch.isMainBranch && !isCurrent ? (
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                          Main
                        </span>
                      ) : null}
                    </div>
                    {branch.distanceLabel ? (
                      <p className="mt-0.5 text-xs font-semibold text-primary">
                        {branch.distanceLabel}
                      </p>
                    ) : null}
                  </div>

                  {branch.badge ? (
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${branch.badge.cls}`}
                    >
                      {branch.badge.label}
                    </span>
                  ) : null}
                </div>

                {fullAddress ? (
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-muted">
                    <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>{fullAddress}</span>
                  </p>
                ) : null}

                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-muted">
                  {branch.phone ? (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="size-3" aria-hidden="true" />
                      {branch.phone}
                    </span>
                  ) : null}
                  {branch.operatingHours ? (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3" aria-hidden="true" />
                      {branch.operatingHours}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  {isValidCoordinates(branch.coordinates?.lat, branch.coordinates?.lng) ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMap(true);
                        setSelectedMapBranchId(branch.id);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <MapPin className="size-3" aria-hidden="true" />
                      <span>{selectedMapBranchId === branch.id && showMap ? "Focused" : "Show on map"}</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-amber-700">
                      Map pin pending
                    </span>
                  )}
                  {directionsUrl ? (
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-primary"
                    >
                      <span>Directions</span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>

                {allowManualBranchSwitch && onSelectBranch && !isCurrent ? (
                  <button
                    type="button"
                    onClick={() => onSelectBranch(branch)}
                    className="rounded-control border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary"
                  >
                    Switch to branch
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      {product && businessSlug ? (
        <ReserveAtStorePanel
          businessSlug={businessSlug}
          product={product}
          branches={enrichedBranches}
        />
      ) : null}
    </section>
  );
}
