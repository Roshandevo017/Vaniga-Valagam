"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Search,
} from "lucide-react";
import { buildDirectionsUrl, isValidCoordinates } from "@/lib/shop/location";

const MapView = dynamic(() => import("../BranchMap"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      className="grid h-[320px] place-items-center rounded-xl border border-black/10 bg-black/[0.03] text-xs opacity-75 sm:h-[380px] lg:h-[430px]"
    >
      Loading interactive map…
    </div>
  ),
});

export default function Nearby({ p, coords, locate, title }) {
  const [selected, setSelected] = useState(null);
  const [area, setArea] = useState("");
  const branches = useMemo(() => (Array.isArray(p?.locations) ? p.locations : []), [p?.locations]);

  const sortedBranches = useMemo(
    () =>
      [...branches].sort((a, b) => {
        const stockDiff = Number(Boolean(b.inStock)) - Number(Boolean(a.inStock));
        if (stockDiff !== 0) return stockDiff;
        const distA = a.distanceKm ?? Infinity;
        const distB = b.distanceKm ?? Infinity;
        if (distA !== distB) return distA - distB;
        if (Boolean(a.isMainBranch) !== Boolean(b.isMainBranch)) {
          return a.isMainBranch ? -1 : 1;
        }
        return String(a.name || "").localeCompare(String(b.name || ""));
      }),
    [branches]
  );

  const mappableBranches = useMemo(
    () =>
      sortedBranches.filter((b) =>
        isValidCoordinates(b?.coordinates?.lat, b?.coordinates?.lng)
      ),
    [sortedBranches]
  );

  const inStockCount = useMemo(
    () => branches.filter((b) => b.inStock).length,
    [branches]
  );

  const shown = useMemo(() => {
    const q = area.trim().toLowerCase();
    if (!q) return sortedBranches;
    return sortedBranches.filter((b) =>
      [b.name, b.code, b.addressLine1, b.city, b.state, b.postalCode]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [sortedBranches, area]);

  function focusBranch(id) {
    if (!id) {
      setSelected(null);
      return;
    }
    setArea("");
    setSelected(id);
    if (typeof window !== "undefined") {
      const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      requestAnimationFrame(() => {
        document.getElementById("store-" + id)?.scrollIntoView({
          block: "nearest",
          behavior: prefersReduced ? "auto" : "smooth",
        });
      });
    }
  }

  return (
    <section className="nearby" aria-labelledby="nearby-heading">
      <div className="nearbyHeader">
        <div>
          <small>{title}</small>
          <div className="nearbyTitleRow">
            <h2 id="nearby-heading">Available Near You</h2>
            {branches.length > 0 && (
              <span className="nearbyCountBadge">
                {inStockCount} of {branches.length}{" "}
                {branches.length === 1 ? "branch" : "branches"} in stock
              </span>
            )}
          </div>
        </div>
        <div className="nearbyGeoBar">
          {coords ? (
            <p className="nearbyGeoNote">
              Sorted by nearest stock · approximate straight-line distance (km).
            </p>
          ) : (
            <p className="nearbyGeoNote">
              Enable location for straight-line distances, or search by area, city or PIN code.
            </p>
          )}
          <div className="nearbyLocateBtn">{locate}</div>
        </div>
      </div>

      {branches[0]?.isNearest && !branches[0].inStock && (
        <div className="nearbyAlert" role="status">
          <AlertCircle size={16} aria-hidden="true" />
          <span>
            Nearest branch (<strong>{branches[0].name}</strong>) currently has no confirmed stock.
            {p.first ? (
              <>
                {" "}
                Next closest available: <strong>{p.first.name}</strong>
                {p.first.distanceLabel ? ` (${p.first.distanceLabel})` : ""}.
              </>
            ) : (
              " Check other branches below or contact the store."
            )}
          </span>
        </div>
      )}

      <div className="atlas">
        <div className="atlasListCol">
          <div className="atlasSearch">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search store addresses"
              placeholder="Area, city or PIN code"
              value={area}
              onChange={(e) => setArea(e.target.value)}
            />
          </div>

          <div className="addresses" role="list" aria-label="Store branches">
            {shown.map((b) => {
              const hasCoords = isValidCoordinates(b.coordinates?.lat, b.coordinates?.lng);
              const isSelected = selected === b.id;
              const fullAddress = [b.addressLine1, b.city, b.state, b.postalCode]
                .filter(Boolean)
                .join(", ");
              const directionsUrl = buildDirectionsUrl(b);

              return (
                <article
                  key={b.id}
                  id={"store-" + b.id}
                  role="listitem"
                  data-selected={isSelected}
                  data-stock={b.inStock ? "in" : "out"}
                  onClick={() => {
                    if (hasCoords) setSelected(b.id);
                  }}
                >
                  <div className="branchCardTop">
                    <div className="branchCardNameRow">
                      <b>
                        <MapPin size={15} aria-hidden="true" />
                        <span>{b.name}</span>
                      </b>
                      {b.isNearest && (
                        <span className="branchTag">Nearest</span>
                      )}
                      {b.isMainBranch && !b.isNearest && (
                        <span className="branchTag">Main</span>
                      )}
                    </div>

                    <span className={b.inStock ? "branchStock yes" : "branchStock out"}>
                      {b.inStock ? (
                        <CheckCircle2 size={13} aria-hidden="true" />
                      ) : (
                        <AlertCircle size={13} aria-hidden="true" />
                      )}
                      <span>
                        {b.availabilityLabel}
                        {b.inStock && b.availableStock != null ? ` · ${b.availableStock} left` : ""}
                      </span>
                    </span>
                  </div>

                  {b.distanceLabel && (
                    <p className="branchDistance">
                      <Navigation size={12} aria-hidden="true" />
                      <span>{b.distanceLabel}</span>
                    </p>
                  )}

                  {fullAddress && <p className="branchAddress">{fullAddress}</p>}

                  <div className="branchMetaRow">
                    {b.operatingHours && (
                      <span className="branchMetaItem">
                        <Clock size={13} aria-hidden="true" />
                        <span>{b.operatingHours}</span>
                      </span>
                    )}
                    {b.phone && (
                      <a
                        className="branchMetaLink"
                        href={"tel:" + b.phone}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Phone size={13} aria-hidden="true" />
                        <span>{b.phone}</span>
                      </a>
                    )}
                  </div>

                  <div className="branchActionsRow">
                    {hasCoords ? (
                      <button
                        type="button"
                        className="branchMapBtn"
                        aria-pressed={isSelected}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(b.id);
                        }}
                      >
                        <MapPin size={13} aria-hidden="true" />
                        <span>{isSelected ? "Focused on map" : "Show on map"}</span>
                      </button>
                    ) : (
                      <span className="branchNoCoords">Map pin unavailable</span>
                    )}

                    {directionsUrl && (
                      <a
                        className="branchDirLink"
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span>Get Directions</span>
                        <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}

            {!shown.length && (
              <div className="branchEmpty">
                {area ? `No branches match "${area}".` : "No active branches configured."}
              </div>
            )}
          </div>
        </div>

        <div className="map">
          {mappableBranches.length > 0 ? (
            <>
              <MapView
                branches={mappableBranches}
                userCoords={coords}
                selectedBranchId={selected}
                onSelectBranch={focusBranch}
              />
              <div className="mapLegend" aria-label="Map legend">
                <span className="legendItem">
                  <span className="legendDot available" aria-hidden="true" />
                  In stock ({mappableBranches.filter((b) => b.inStock).length})
                </span>
                {mappableBranches.some((b) => !b.inStock) && (
                  <span className="legendItem">
                    <span className="legendDot unavailable" aria-hidden="true" />
                    Out of stock ({mappableBranches.filter((b) => !b.inStock).length})
                  </span>
                )}
                {coords && (
                  <span className="legendItem">
                    <span className="legendDot user" aria-hidden="true" />
                    Your location
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="mapFallback">
              <MapPin size={24} aria-hidden="true" />
              <strong>Map coordinates are not available yet</strong>
              <p>
                {branches.length > 0
                  ? "Use the branch addresses, phone numbers, or Directions links on the left to reach a store."
                  : "No active store locations are available."}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
