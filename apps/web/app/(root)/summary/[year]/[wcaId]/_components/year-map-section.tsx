"use client";

import type { GeoJSONProps } from "react-leaflet";
import { MapContainer } from "@/app/(root)/persons/[id]/_components/map-container";
import type { YearMapLocation } from "../_lib/summary-extra";

export function YearMapSection({
  locations,
  statesData,
}: {
  locations: YearMapLocation[];
  statesData: GeoJSONProps["data"] | null;
}) {
  if (locations.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Mapa del año</h2>
      <p className="text-muted-foreground text-sm sm:text-base">
        Competencias del año por ubicación y estado.
      </p>
      <MapContainer locations={locations} statesData={statesData} />
    </section>
  );
}
