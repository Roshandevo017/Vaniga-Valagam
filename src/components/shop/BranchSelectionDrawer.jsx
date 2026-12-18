"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Check,
  ExternalLink,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Store,
} from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import {
  buildDirectionsUrl,
  fetchReverseGeocode,
  isValidCoordinates,
  readCachedLocation,
  sortBranchesWithDistance,
  writeCachedLocation,
} from "@/lib/shop/location";
import { DURATION, EASE } from "@/lib/motion/tokens";

const LazyBranchMap = dynamic(() => import("./BranchMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[220px] place-items-center rounded-xl border border-border bg-surface-muted text-xs text-ink-muted">
      Loading map...
    </div>
  ),
});

export function BranchSelectionDrawer({
  open,
  onClose,
  branches = [],
  activeBranchId = null,
  mainBranchId = null,
  cartItemCount = 0,
  onConfirmBranch,
}) {
  const [selectedId, setSelectedId] = useState(activeBranchId || mainBranchId || "");
  const [search, setSearch] = useState("");
  const [userCoords, setUserCoords] = useState(null);
  const [locationMeta, setLocationMeta] = useState({
    accuracy: null,
    timestamp: null,
    address: null,
    addressUnavailable: false,
    stale: false,
  });
  const [geoStatus, setGeoStatus] = useState("idle"); // idle | locating | granted | denied | unavailable
  const [geoError, setGeoError] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const locatingRef = useRef(false);
  const requestSeqRef = useRef(0);
  const wasOpenRef = useRef(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setSelectedId(activeBranchId || mainBranchId || branches[0]?.id || "");
      setConfirming(false);
    }

    // Restore cached GPS location if available
    const cached = readCachedLocation();
    if (cached) {
      setUserCoords({ lat: cached.lat, lng: cached.lng });
      setLocationMeta({
        accuracy: cached.accuracy,
        timestamp: cached.timestamp,
        address: cached.address,
        addressUnavailable: !cached.address,
        stale: cached.stale,
      });
      setGeoStatus("granted");
      setGeoError("");
      if (!cached.address) {
        fetchReverseGeocode(cached.lat, cached.lng).then((res) => {
          if (res?.address) {
            writeCachedLocation({ ...cached, address: res.address });
            setLocationMeta((prev) => ({
              ...prev,
              address: res.address,
              addressUnavailable: false,
            }));
          } else {
            setLocationMeta((prev) => ({ ...prev, addressUnavailable: true }));
          }
        });
      }
    }

    // Check browser permission state without triggering a prompt
    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((perm) => {
          if (perm.state === "denied") {
            setGeoStatus("denied");
            setGeoError(
              "Location permission was denied. Enable location access in your browser or choose a branch manually below."
            );
          }
        })
        .catch(() => {});
    }
  }, [open, activeBranchId, mainBranchId, branches]);

  const { branches: sortedBranches } = useMemo(
    () => sortBranchesWithDistance(branches, userCoords, mainBranchId),
    [branches, userCoords, mainBranchId]
  );

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedBranches;
    return sortedBranches.filter((b) =>
      [b.name, b.city, b.state, b.addressLine1, b.postalCode, b.code]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [sortedBranches, search]);

  const selectedBranch = useMemo(
    () => sortedBranches.find((b) => b.id === selectedId) || null,
    [sortedBranches, selectedId]
  );

  const requestLocation = useCallback(
    (forceRefresh = false) => {
      if (locatingRef.current) return;
      if (typeof window === "undefined" || !("geolocation" in navigator)) {
        setGeoStatus("unavailable");
        setGeoError("Location detection is not supported in this browser. Please select a branch manually.");
        return;
      }

      if (!forceRefresh) {
        const cached = readCachedLocation();
        if (cached && !cached.stale) {
          setUserCoords({ lat: cached.lat, lng: cached.lng });
          setLocationMeta({
            accuracy: cached.accuracy,
            timestamp: cached.timestamp,
            address: cached.address,
            addressUnavailable: !cached.address,
            stale: false,
          });
          setGeoStatus("granted");
          setGeoError("");
          return;
        }
      }

      locatingRef.current = true;
      const reqId = ++requestSeqRef.current;
      setGeoStatus("locating");
      setGeoError("");

      const handleSuccess = (position) => {
        if (reqId !== requestSeqRef.current) return;
        locatingRef.current = false;
        const lat = position.coords?.latitude;
        const lng = position.coords?.longitude;
        const accuracy = position.coords?.accuracy ?? null;
        const timestamp = position.timestamp || Date.now();

        if (!isValidCoordinates(lat, lng)) {
          setGeoStatus("unavailable");
          setGeoError("Received invalid location coordinates. Please select a branch manually.");
          return;
        }

        // Branch distance calculation & nearest-branch matching proceed immediately with GPS coords
        setUserCoords({ lat, lng });
        const { branches: nextSorted, nearestBranchId } = sortBranchesWithDistance(
          branches,
          { lat, lng },
          mainBranchId
        );
        if (nearestBranchId) {
          setSelectedId(nearestBranchId);
          const nearestBranch = nextSorted.find((b) => b.id === nearestBranchId);
          if (nearestBranch) {
            Promise.resolve(onConfirmBranch?.(nearestBranch, { isManual: false })).then(() => {
              if (nearestBranch.id !== activeBranchId) {
                onClose?.();
              }
            });
          }
        }
        setLocationMeta({
          accuracy: Number.isFinite(Number(accuracy)) ? Math.round(Number(accuracy)) : null,
          timestamp,
          address: null,
          addressUnavailable: false,
          stale: false,
        });
        setGeoStatus("granted");
        writeCachedLocation({ lat, lng, accuracy, timestamp, address: null });

        // Reverse geocode asynchronously; failure never blocks branch selection
        fetchReverseGeocode(lat, lng).then((geoRes) => {
          if (geoRes && !geoRes.addressUnavailable && geoRes.address) {
            writeCachedLocation({ lat, lng, accuracy, timestamp, address: geoRes.address });
            setLocationMeta((prev) => ({
              ...prev,
              address: geoRes.address,
              addressUnavailable: false,
            }));
          } else {
            setLocationMeta((prev) => ({
              ...prev,
              addressUnavailable: true,
            }));
          }
        });
      };

      const handleFailure = (err) => {
        if (reqId !== requestSeqRef.current) return;
        locatingRef.current = false;
        if (err?.code === 1) {
          setGeoStatus("denied");
          setGeoError(
            "Location permission was denied. You can enable it in browser settings or choose your preferred branch below."
          );
        } else if (err?.code === 3) {
          setGeoStatus("unavailable");
          setGeoError(
            "Location detection timed out. Please retry or select your preferred branch manually below."
          );
        } else {
          setGeoStatus("unavailable");
          setGeoError(
            "GPS location is currently unavailable. Please retry or select a branch manually below."
          );
        }
      };

      // Try high accuracy first (fresh if forceRefresh), then fall back to standard accuracy on timeout/unavailable
      navigator.geolocation.getCurrentPosition(
        handleSuccess,
        (err) => {
          if (err?.code === 2 || err?.code === 3) {
            navigator.geolocation.getCurrentPosition(handleSuccess, handleFailure, {
              enableHighAccuracy: false,
              timeout: 10000,
              maximumAge: forceRefresh ? 0 : 120000,
            });
          } else {
            handleFailure(err);
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: forceRefresh ? 0 : 60000,
        }
      );
    },
    [branches, mainBranchId, activeBranchId, onConfirmBranch, onClose]
  );

  const handleConfirm = async () => {
    if (!selectedBranch || confirming) return;
    setConfirming(true);
    try {
      await onConfirmBranch?.(selectedBranch, { isManual: true });
      onClose?.();
    } finally {
      setConfirming(false);
    }
  };

  const hasMappableBranches = sortedBranches.some((b) =>
    isValidCoordinates(b.coordinates?.lat, b.coordinates?.lng)
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Choose your branch"
      subtitle="Find the nearest store or select your preferred branch."
      size="md"
      resetKey={open ? "open" : "closed"}
      footer={
        <div className="space-y-2.5">
          {cartItemCount > 0 && selectedBranch && selectedBranch.id !== activeBranchId ? (
            <p className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning">
              You have {cartItemCount} {cartItemCount === 1 ? "item" : "items"} in your cart. Switching to{" "}
              <strong>{selectedBranch.name}</strong> will revalidate item availability and branch pricing.
            </p>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Selected branch
            </p>
            <p className="truncate text-sm font-semibold text-ink">
              {selectedBranch ? selectedBranch.name : "No branch selected"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!selectedBranch || confirming}
            aria-busy={confirming}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-control bg-primary px-5 py-2 text-sm font-semibold text-on-primary shadow-card transition duration-150 hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {confirming ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Updating...</span>
              </>
            ) : (
              <span>Confirm branch</span>
            )}
          </button>
        </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Current Location Section */}
        <div className="rounded-xl border border-border bg-surface-muted p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-surface text-primary">
                <Navigation className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">
                  {geoStatus === "locating"
                    ? "Detecting location..."
                    : geoStatus === "granted"
                      ? locationMeta.stale
                        ? "Cached location (stale)"
                        : "Location detected"
                      : geoStatus === "denied"
                        ? "Location permission denied"
                        : geoStatus === "unavailable"
                          ? "GPS unavailable"
                          : "Find the nearest branch"}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                  {geoStatus === "granted" ? (
                    locationMeta.address?.formatted ? (
                      <>
                        <span className="font-medium text-ink">
                          {locationMeta.address.formatted}
                        </span>
                        {locationMeta.accuracy
                          ? ` · ±${locationMeta.accuracy} m`
                          : ""}
                      </>
                    ) : locationMeta.addressUnavailable ? (
                      "Address unavailable · distances calculated using GPS coordinates."
                    ) : (
                      "Resolving address... Branches are sorted by straight-line distance."
                    )
                  ) : (
                    "Share your location to check approximate distance and local stock availability, or select a branch manually below."
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => requestLocation(true)}
              disabled={geoStatus === "locating"}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-surface-subtle disabled:opacity-60"
            >
              {geoStatus === "locating" ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  <span>Detecting...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  <span>Use My Current Location</span>
                </>
              )}
            </button>
          </div>
          {geoError ? (
            <p className="mt-2.5 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-xs text-warning">
              {geoError}
            </p>
          ) : null}
        </div>

        {/* Branch Search */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by branch name, city, or address"
            aria-label="Search branches"
            className="h-10 w-full rounded-control border border-border bg-surface pr-3 pl-9 text-sm text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {/* Optional Expandable Map */}
        {hasMappableBranches ? (
          <div>
            <button
              type="button"
              onClick={() => setShowMap((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <MapIcon className="size-3.5" aria-hidden="true" />
              <span>{showMap ? "Hide branch map" : "Show branch map"}</span>
            </button>
            {showMap ? (
              <div className="mt-2.5">
                <LazyBranchMap
                  branches={sortedBranches}
                  selectedBranchId={selectedId}
                  userCoords={userCoords}
                  onSelectBranch={(id) => setSelectedId(id)}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Branch List */}
        {branches.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface-muted px-4 py-8 text-center">
            <Store className="mx-auto size-7 text-ink-muted" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-ink">No active branches available</p>
            <p className="mt-1 text-xs text-ink-muted">
              This store has not published any active branches yet.
            </p>
          </div>
        ) : filteredBranches.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface-muted px-4 py-8 text-center">
            <p className="text-sm font-semibold text-ink">No matching branches</p>
            <p className="mt-1 text-xs text-ink-muted">
              Try a different city, branch name, or clear your search.
            </p>
          </div>
        ) : (
          <div
            role="radiogroup"
            aria-label="Available branches"
            className="space-y-2.5"
          >
            {filteredBranches.map((branch) => {
              const isSelected = branch.id === selectedId;
              const directionsUrl = buildDirectionsUrl(branch);
              const addressText = [
                branch.addressLine1,
                branch.city,
                branch.state,
                branch.postalCode,
              ]
                .filter(Boolean)
                .join(", ");

              return (
                <motion.div
                  key={branch.id}
                  layout={!prefersReducedMotion}
                  transition={{
                    duration: prefersReducedMotion ? 0 : DURATION.hover,
                    ease: EASE.standard,
                  }}
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={0}
                  onClick={() => setSelectedId(branch.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(branch.id);
                    }
                  }}
                  className={`cursor-pointer rounded-xl border p-3.5 transition duration-150 focus:outline-none focus:ring-2 focus:ring-primary/30 ${
                    isSelected
                      ? "border-primary bg-sage-soft/60 shadow-card"
                      : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-ink">
                          {branch.name}
                        </span>
                        {branch.isMainBranch ? (
                          <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                            Main Branch
                          </span>
                        ) : null}
                        {branch.isNearest ? (
                          <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                            Nearest Branch
                          </span>
                        ) : null}
                      </div>

                      {addressText ? (
                        <p className="mt-1 flex items-start gap-1 text-xs text-ink-muted">
                          <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                          <span>{addressText}</span>
                        </p>
                      ) : null}

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                        {branch.distanceLabel ? (
                          <span className="font-medium text-ink">
                            {branch.distanceLabel}
                          </span>
                        ) : null}
                        {branch.operatingHours ? (
                          <span>{branch.operatingHours}</span>
                        ) : null}
                        {directionsUrl ? (
                          <a
                            href={directionsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                          >
                            <span>Get Directions</span>
                            <ExternalLink className="size-3" aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition ${
                        isSelected
                          ? "border-primary bg-primary text-on-primary"
                          : "border-border-strong bg-surface"
                      }`}
                    >
                      {isSelected ? <Check className="size-3" /> : null}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </Drawer>
  );
}
