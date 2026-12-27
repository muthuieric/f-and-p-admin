import type { ReactNode } from "react";
import type { LatLng } from "@/types";

/**
 * The contract between the app and a map library. Pages use <MapView> with these
 * props only; to change provider, write one component that accepts them and
 * register it in MapProvider.tsx.
 */
export interface MapMarker {
  id: string;
  position: LatLng;
  kind: "rider" | "stop" | "destination" | "pin";
  label: string;
  heading?: number | null;
  /** Dimmed: this is a last known position, not a live one */
  stale?: boolean;
  selected?: boolean;
  draggable?: boolean;
  popup?: ReactNode;
}
export interface MapLine {
  id: string;
  path: [number, number][];
  dashed?: boolean;
}
export interface MapCircle {
  id: string;
  center: LatLng;
  radiusM: number;
}
export interface MapViewProps {
  label: string;
  markers: MapMarker[];
  lines?: MapLine[];
  circles?: MapCircle[];
  center?: LatLng;
  zoom?: number;
  /** The map moves only when `key` changes, so it never fights the user's panning */
  focus?: { key: string; points: LatLng[] };
  /** Group nearby stops into numbered clusters */
  cluster?: boolean;
  onMapClick?: (at: LatLng) => void;
  onMarkerClick?: (id: string) => void;
  onMarkerDragEnd?: (id: string, at: LatLng) => void;
}

export const NAIROBI: LatLng = { lat: -1.286389, lng: 36.817223 };
