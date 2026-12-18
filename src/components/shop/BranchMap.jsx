"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Maximize2 } from "lucide-react";
import { buildDirectionsUrl, isValidCoordinates } from "@/lib/shop/location";

function createPinIcon({ available, selected, accent }) {
  const fill = available ? accent || "#14604a" : "#64748b";
  const ring = selected ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.85)";
  const size = selected ? 34 : 26;
  const height = selected ? 42 : 32;
  const html = `
    <div style="display:grid;place-items:center;width:${size}px;height:${height}px;transform:translateY(-4px);filter:drop-shadow(0 3px 6px rgba(15,23,42,0.28));">
      <svg width="${size}" height="${height}" viewBox="0 0 28 34" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M14 1.5C7.1 1.5 1.5 7.1 1.5 14C1.5 23.2 14 32.5 14 32.5C14 32.5 26.5 23.2 26.5 14C26.5 7.1 20.9 1.5 14 1.5Z" fill="${fill}" stroke="${ring}" stroke-width="${selected ? 2.6 : 2}"/>
        <circle cx="14" cy="13.5" r="${selected ? 5.2 : 4.2}" fill="#ffffff"/>
        ${!available ? `<line x1="9.5" y1="9" x2="18.5" y2="18" stroke="${fill}" stroke-width="2" stroke-linecap="round"/>` : ""}
      </svg>
    </div>
  `;
  return L.divIcon({
    className: "vv-map-pin-icon",
    html,
    iconSize: [size, height],
    iconAnchor: [size / 2, height - 2],
    popupAnchor: [0, -(height - 6)],
  });
}

function createUserLocationIcon() {
  const html = `
    <div style="position:relative;width:22px;height:22px;display:grid;place-items:center;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,0.22);"></span>
      <span style="width:12px;height:12px;border-radius:9999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);"></span>
    </div>
  `;
  return L.divIcon({
    className: "vv-map-user-icon",
    html,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -10],
  });
}

function buildBranchPopupElement(branch) {
  const root = document.createElement("div");
  root.className = "vv-map-popup";
  root.style.minWidth = "190px";
  root.style.maxWidth = "250px";
  root.style.fontFamily = "inherit";
  root.style.lineHeight = "1.45";
  root.style.color = "#0f172a";

  const titleRow = document.createElement("div");
  titleRow.style.display = "flex";
  titleRow.style.alignItems = "center";
  titleRow.style.justifyContent = "space-between";
  titleRow.style.gap = "8px";
  titleRow.style.marginBottom = "4px";

  const title = document.createElement("strong");
  title.style.fontSize = "13.5px";
  title.style.fontWeight = "700";
  title.textContent = branch.name || "Store Branch";
  titleRow.appendChild(title);

  if (branch.isMainBranch) {
    const mainTag = document.createElement("span");
    mainTag.textContent = "Main";
    mainTag.style.fontSize = "10px";
    mainTag.style.fontWeight = "700";
    mainTag.style.padding = "1px 6px";
    mainTag.style.borderRadius = "9999px";
    mainTag.style.background = "#e2e8f0";
    mainTag.style.color = "#334155";
    titleRow.appendChild(mainTag);
  }
  root.appendChild(titleRow);

  if (branch.availabilityLabel) {
    const status = document.createElement("div");
    status.style.fontSize = "11.5px";
    status.style.fontWeight = "600";
    status.style.marginBottom = "5px";
    status.style.color = branch.inStock ? "#0f766e" : "#9f1239";
    const stockExtra =
      branch.inStock && branch.availableStock != null
        ? ` · ${branch.availableStock} left`
        : "";
    status.textContent = `${branch.availabilityLabel}${stockExtra}`;
    root.appendChild(status);
  }

  const fullAddress = [
    branch.addressLine1,
    branch.city,
    branch.state,
    branch.postalCode,
  ]
    .filter(Boolean)
    .join(", ");

  if (fullAddress) {
    const addr = document.createElement("p");
    addr.style.margin = "0 0 4px";
    addr.style.fontSize = "12px";
    addr.style.color = "#475569";
    addr.textContent = fullAddress;
    root.appendChild(addr);
  }

  if (branch.operatingHours) {
    const hoursEl = document.createElement("p");
    hoursEl.style.margin = "0 0 4px";
    hoursEl.style.fontSize = "11.5px";
    hoursEl.style.color = "#475569";
    hoursEl.textContent = `Hours: ${branch.operatingHours}`;
    root.appendChild(hoursEl);
  }

  if (branch.distanceLabel) {
    const dist = document.createElement("p");
    dist.style.margin = "0 0 4px";
    dist.style.fontSize = "11.5px";
    dist.style.fontWeight = "600";
    dist.style.color = "#0f172a";
    dist.textContent = branch.distanceLabel;
    root.appendChild(dist);
  }

  const linksRow = document.createElement("div");
  linksRow.style.display = "flex";
  linksRow.style.flexWrap = "wrap";
  linksRow.style.gap = "10px";
  linksRow.style.marginTop = "6px";
  linksRow.style.paddingTop = "6px";
  linksRow.style.borderTop = "1px solid #e2e8f0";

  if (branch.phone) {
    const tel = document.createElement("a");
    tel.href = `tel:${branch.phone}`;
    tel.textContent = branch.phone;
    tel.style.fontSize = "11.5px";
    tel.style.fontWeight = "600";
    tel.style.color = "#0f172a";
    tel.style.textDecoration = "underline";
    linksRow.appendChild(tel);
  }

  const directionsUrl = buildDirectionsUrl(branch);
  if (directionsUrl) {
    const dir = document.createElement("a");
    dir.href = directionsUrl;
    dir.target = "_blank";
    dir.rel = "noopener noreferrer";
    dir.textContent = "Get Directions ↗";
    dir.style.fontSize = "11.5px";
    dir.style.fontWeight = "600";
    dir.style.color = "#0f766e";
    dir.style.textDecoration = "underline";
    linksRow.appendChild(dir);
  }

  if (linksRow.childElementCount > 0) {
    root.appendChild(linksRow);
  }

  return root;
}

/**
 * Applies deterministic radial offsets when two or more branches share identical or
 * nearly identical coordinates so every branch pin remains individually clickable.
 */
function spreadOverlappingBranches(list) {
  const result = list.map((b) => ({
    branch: b,
    displayLat: b.coordinates.lat,
    displayLng: b.coordinates.lng,
  }));
  const visited = new Set();
  for (let i = 0; i < result.length; i++) {
    if (visited.has(i)) continue;
    const cluster = [i];
    for (let j = i + 1; j < result.length; j++) {
      if (visited.has(j)) continue;
      const dLat = Math.abs(result[i].displayLat - result[j].displayLat);
      const dLng = Math.abs(result[i].displayLng - result[j].displayLng);
      if (dLat < 0.00012 && dLng < 0.00012) {
        cluster.push(j);
      }
    }
    if (cluster.length > 1) {
      const radius = 0.00038;
      cluster.forEach((idx, pos) => {
        visited.add(idx);
        const angle = (2 * Math.PI * pos) / cluster.length;
        result[idx].displayLat += radius * Math.cos(angle);
        result[idx].displayLng += radius * Math.sin(angle);
      });
    } else {
      visited.add(i);
    }
  }
  return result;
}

/**
 * Lazy-loaded OpenStreetMap + Leaflet branch map.
 * Displays active business branches (with stock distinction) and optional customer GPS location.
 */
export default function BranchMap({
  branches = [],
  selectedBranchId = null,
  userCoords = null,
  onSelectBranch,
  heightClass = "h-[320px] sm:h-[380px] lg:h-[430px]",
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const markersByIdRef = useRef(new Map());
  const boundsRef = useRef([]);
  const onSelectBranchRef = useRef(onSelectBranch);
  const didInitialFitRef = useRef(false);
  const prevSelectedRef = useRef(selectedBranchId);
  const [tileError, setTileError] = useState(false);

  onSelectBranchRef.current = onSelectBranch;

  const mappableBranches = useMemo(
    () =>
      (Array.isArray(branches) ? branches : []).filter((b) =>
        isValidCoordinates(b?.coordinates?.lat, b?.coordinates?.lng)
      ),
    [branches]
  );

  const positionedBranches = useMemo(
    () => spreadOverlappingBranches(mappableBranches),
    [mappableBranches]
  );

  const hasMappable = mappableBranches.length > 0;

  const fitAllBounds = useCallback((animate = true) => {
    const map = mapRef.current;
    const pts = boundsRef.current;
    if (!map || !pts.length) return;
    if (pts.length > 1) {
      map.fitBounds(pts, {
        padding: [36, 36],
        maxZoom: 14,
        animate,
      });
    } else {
      map.setView(pts[0], 13, { animate });
    }
  }, []);

  useEffect(() => {
    if (!hasMappable || !containerRef.current || mapRef.current) return;

    const firstCoord = mappableBranches[0]?.coordinates || userCoords || { lat: 11.0168, lng: 76.9558 };
    const map = L.map(containerRef.current, {
      center: [firstCoord.lat, firstCoord.lng],
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    const tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    });
    tiles.on("tileerror", () => setTileError(true));
    tiles.addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize({ pan: false });
          })
        : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    const invalidateTimer = setTimeout(() => {
      map.invalidateSize({ pan: false });
    }, 180);

    const markersMap = markersByIdRef.current;

    return () => {
      clearTimeout(invalidateTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      didInitialFitRef.current = false;
      markersMap.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMappable]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersByIdRef.current.clear();
    const bounds = [];

    let accent = "#14604a";
    if (typeof window !== "undefined" && containerRef.current) {
      const computed = getComputedStyle(containerRef.current).getPropertyValue("--accent").trim();
      if (computed) accent = computed;
    }

    for (const { branch, displayLat, displayLng } of positionedBranches) {
      const isSelected = branch.id === selectedBranchId;
      const available = branch.inStock !== false;
      bounds.push([displayLat, displayLng]);

      const marker = L.marker([displayLat, displayLng], {
        icon: createPinIcon({ available, selected: isSelected, accent }),
        zIndexOffset: isSelected ? 400 : available ? 100 : 0,
        title: branch.name || "Branch location",
      });

      marker.bindPopup(buildBranchPopupElement(branch), {
        maxWidth: 260,
        closeButton: true,
      });

      marker.on("click", () => {
        onSelectBranchRef.current?.(branch.id);
      });

      marker.addTo(group);
      markersByIdRef.current.set(branch.id, marker);
    }

    if (userCoords && isValidCoordinates(userCoords.lat, userCoords.lng)) {
      bounds.push([userCoords.lat, userCoords.lng]);
      const userMarker = L.marker([userCoords.lat, userCoords.lng], {
        icon: createUserLocationIcon(),
        zIndexOffset: 250,
        title: "Your location",
      });
      userMarker.bindPopup("Your current location");
      userMarker.addTo(group);
    }

    boundsRef.current = bounds;

    if (!didInitialFitRef.current || !selectedBranchId) {
      didInitialFitRef.current = true;
      fitAllBounds(false);
    }
  }, [positionedBranches, selectedBranchId, userCoords, fitAllBounds]);

  useEffect(() => {
    const map = mapRef.current;
    const prevSelected = prevSelectedRef.current;
    prevSelectedRef.current = selectedBranchId;

    if (!map || !selectedBranchId) return;
    // Do not hijack initial bounds on mount if selectedBranchId was pre-populated
    if (prevSelected === selectedBranchId && !didInitialFitRef.current) return;
    if (prevSelected === selectedBranchId) return;

    const marker = markersByIdRef.current.get(selectedBranchId);
    if (!marker) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    const targetLatLng = marker.getLatLng();
    const nextZoom = Math.max(map.getZoom(), 14);
    if (prefersReduced) {
      map.setView(targetLatLng, nextZoom, { animate: false });
    } else {
      map.flyTo(targetLatLng, nextZoom, { duration: 0.55 });
    }
    marker.openPopup();
  }, [selectedBranchId, positionedBranches]);

  if (!hasMappable) {
    return (
      <div className="rounded-xl border border-border bg-surface-muted px-4 py-8 text-center text-xs text-ink-muted">
        Verified map coordinates are not available for these store branches yet.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-surface shadow-card">
      <div
        ref={containerRef}
        className={`${heightClass} w-full`}
        role="region"
        aria-label="Interactive branch locations map"
      />
      <button
        type="button"
        onClick={() => {
          mapRef.current?.closePopup();
          onSelectBranchRef.current?.(null);
          fitAllBounds(true);
        }}
        title={`Recenter map to show all ${mappableBranches.length} branches`}
        aria-label={`Recenter map to show all ${mappableBranches.length} branches`}
        className="absolute right-3 top-3 z-[450] inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur-sm transition hover:bg-white"
      >
        <Maximize2 className="size-3.5" aria-hidden="true" />
        <span>Show all ({mappableBranches.length})</span>
      </button>
      {tileError ? (
        <div className="border-t border-border bg-surface-muted px-3 py-1.5 text-[11px] text-ink-muted">
          Map tiles could not load completely. Branch markers and directions remain active.
        </div>
      ) : null}
    </div>
  );
}
