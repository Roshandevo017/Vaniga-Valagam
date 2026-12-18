"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { isValidCoordinates } from "@/lib/shop/location";

/**
 * Lazy-loaded OpenStreetMap + Leaflet branch map.
 * Displays eligible business branches and optional customer location.
 */
export default function BranchMap({
  branches = [],
  selectedBranchId = null,
  userCoords = null,
  onSelectBranch,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  const mappableBranches = branches.filter((b) =>
    isValidCoordinates(b.coordinates?.lat, b.coordinates?.lng)
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const firstCoord = mappableBranches[0]?.coordinates || userCoords || { lat: 11.0168, lng: 76.9558 };
    const map = L.map(containerRef.current, {
      center: [firstCoord.lat, firstCoord.lng],
      zoom: 11,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds = [];

    for (const branch of mappableBranches) {
      const { lat, lng } = branch.coordinates;
      const isSelected = branch.id === selectedBranchId;
      bounds.push([lat, lng]);

      const hasStockFlag = typeof branch.inStock === "boolean";
      const strokeColor = isSelected
        ? "#0C2922"
        : hasStockFlag && !branch.inStock
          ? "#991b1b"
          : "#236B50";
      const fillColor = isSelected
        ? "#CBE88B"
        : hasStockFlag && !branch.inStock
          ? "#fca5a5"
          : "#236B50";

      const marker = L.circleMarker([lat, lng], {
        radius: isSelected ? 10 : 7,
        color: strokeColor,
        weight: isSelected ? 3 : 2,
        fillColor,
        fillOpacity: isSelected ? 0.95 : 0.85,
      });

      const title = branch.name || "Branch";
      const sub = [branch.city, branch.distanceLabel, branch.availabilityLabel].filter(Boolean).join(" · ");
      const fullAddr = [branch.addressLine1, branch.city, branch.state, branch.postalCode].filter(Boolean).join(", ");
      marker.bindTooltip(
        `<div style="font-size:12px;line-height:1.35"><strong>${title}</strong>${sub ? `<div>${sub}</div>` : ""}${fullAddr ? `<div style="opacity:0.8">${fullAddr}</div>` : ""}</div>`,
        {
          direction: "top",
          offset: [0, -6],
        }
      );

      marker.on("click", () => {
        onSelectBranch?.(branch.id);
      });

      marker.addTo(group);
    }

    if (userCoords && isValidCoordinates(userCoords.lat, userCoords.lng)) {
      bounds.push([userCoords.lat, userCoords.lng]);
      const userMarker = L.circleMarker([userCoords.lat, userCoords.lng], {
        radius: 7,
        color: "#ffffff",
        weight: 2.5,
        fillColor: "#18231E",
        fillOpacity: 1,
      });
      userMarker.bindTooltip("Your location", { direction: "top", offset: [0, -6] });
      userMarker.addTo(group);
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    }
  }, [mappableBranches, selectedBranchId, userCoords, onSelectBranch]);

  if (!mappableBranches.length) {
    return (
      <div className="rounded-xl border border-border bg-surface-muted px-4 py-6 text-center text-xs text-ink-muted">
        Map coordinates are not configured for these branches yet. You can still select any branch from the list above.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
      <div
        ref={containerRef}
        className="h-[220px] w-full"
        aria-label="Branch locations map"
      />
    </div>
  );
}
