"use client";

import { useEffect, useRef } from "react";
import type { GeoJSONProps } from "react-leaflet";
import type { Map as LeafletMap } from "leaflet";
import { useTheme } from "next-themes";

import { disposeLeafletMap } from "@/lib/dispose-leaflet-map";
import { getMapTileConfig } from "@/lib/map-tiles";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";

type TeamStateMapProps = {
  statesData: GeoJSONProps["data"];
};

export function TeamStateMap({ statesData }: TeamStateMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      disposeLeafletMap(mapRef.current);
      mapRef.current = null;
    }

    const node = containerRef.current as HTMLDivElement & {
      _leaflet_id?: number;
    };
    delete node._leaflet_id;

    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Leaflet must load client-side
    const L = require("leaflet") as typeof import("leaflet");

    const map = L.map(containerRef.current, {
      zoomControl: false,
      scrollWheelZoom: false,
      dragging: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      attributionControl: true,
    }).setView([23.6345, -102.5528], 5);

    mapRef.current = map;

    const tiles = getMapTileConfig(resolvedTheme);
    L.tileLayer(tiles.url, {
      attribution: tiles.attribution,
      ...(tiles.subdomains ? { subdomains: tiles.subdomains } : {}),
    }).addTo(map);

    const geoJsonLayer = L.geoJSON(
      statesData as Parameters<typeof L.geoJSON>[0],
      {
        style: {
          color: "#0f766e",
          weight: 2,
          opacity: 1,
          fillColor: "#14b8a6",
          fillOpacity: 0.55,
        },
      },
    ).addTo(map);

    const bounds = geoJsonLayer.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [20, 20], maxZoom: 8 });
    }

    const rafId = requestAnimationFrame(() => {
      if (mapRef.current !== map || !map.getContainer()) return;
      map.invalidateSize();
    });

    return () => {
      cancelAnimationFrame(rafId);
      disposeLeafletMap(map);
      mapRef.current = null;
      delete node._leaflet_id;
    };
  }, [statesData, resolvedTheme]);

  return (
    <div
      ref={containerRef}
      className="isolate z-0 h-full w-full min-w-0 max-w-full"
    />
  );
}
