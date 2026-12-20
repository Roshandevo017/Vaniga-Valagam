"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export default function LeafletGeoMap({ pins = [] }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current).setView([11.1271, 78.6569], 6);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    const markers = L.layerGroup().addTo(map);
    const bounds = [];

    for (const p of pins) {
      const m = L.circleMarker([p.lat, p.lng], {
        radius: 7,
        color: p.status === "ACTIVE" ? "#236B50" : "#B96B4D",
        fillOpacity: 0.75,
      }).bindPopup(`<strong>${p.businessName}</strong><br/>${p.branchName}<br/>${p.city}, ${p.state} (${p.status})`);
      markers.addLayer(m);
      bounds.push([p.lat, p.lng]);
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 12 });
    }

    return () => {
      markers.remove();
    };
  }, [pins]);

  return <div ref={containerRef} className="h-[380px] w-full rounded-card border border-border z-0" />;
}
