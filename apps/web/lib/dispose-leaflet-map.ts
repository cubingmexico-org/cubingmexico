import type { Map } from "leaflet";

/** Cancel zoom/pan timers before tearing the map down so Leaflet does not read a removed pane. */
export function disposeLeafletMap(map: Map | null | undefined): void {
  if (!map) return;
  map.stop();
  map.remove();
}
