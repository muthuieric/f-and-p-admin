import type { LatLng } from "@/types";
import type { MapMarker } from "./types";

export type ClusterItem =
  | { type: "marker"; marker: MapMarker }
  | { type: "cluster"; id: string; position: LatLng; markers: MapMarker[] };

/** Web Mercator pixel position at a zoom level. */
function project({ lat, lng }: LatLng, zoom: number) {
  const scale = 256 * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale };
}

/** Groups stops closer than `radius` pixels. Riders and selected markers never merge. */
export function clusterMarkers(markers: MapMarker[], zoom: number, radius = 48, maxZoom = 16): ClusterItem[] {
  const single = (marker: MapMarker): ClusterItem => ({ type: "marker", marker });
  if (zoom >= maxZoom) return markers.map(single);

  const groups: { x: number; y: number; markers: MapMarker[] }[] = [];
  const out: ClusterItem[] = [];
  for (const m of markers) {
    if (m.kind !== "stop" || m.selected) {
      out.push(single(m));
      continue;
    }
    const { x, y } = project(m.position, zoom);
    // Join the first group in reach. A fixed grid would split neighbours that sit across a cell edge
    const near = groups.find((g) => Math.hypot(g.x - x, g.y - y) < radius);
    if (near) near.markers.push(m);
    else groups.push({ x, y, markers: [m] });
  }
  for (const { markers: group } of groups) {
    if (group.length === 1) {
      out.push(single(group[0]));
      continue;
    }
    const mean = (pick: (p: LatLng) => number) => group.reduce((sum, m) => sum + pick(m.position), 0) / group.length;
    out.push({ type: "cluster", id: `cluster-${zoom}-${group[0].id}`, position: { lat: mean((p) => p.lat), lng: mean((p) => p.lng) }, markers: group });
  }
  return out;
}
