import type { FleetRider } from "@/types";

export const STALE_AFTER_MS = 5 * 60_000;

export interface LocationEvent {
  driverId: string;
  name?: string;
  latitude: number;
  longitude: number;
  heading?: number | null;
  recordedAt?: string;
}

/** Applies a live position, ignoring one that arrives late and is older than what we show. */
export function applyLocation(riders: FleetRider[], e: LocationEvent, now = new Date()): FleetRider[] {
  const recordedAt = e.recordedAt ?? now.toISOString();
  const current = riders.find((r) => r.id === e.driverId);
  if (current && new Date(current.recordedAt) >= new Date(recordedAt)) return riders;
  const next: FleetRider = {
    id: e.driverId,
    name: e.name ?? current?.name ?? "Driver",
    lat: e.latitude,
    lng: e.longitude,
    heading: e.heading ?? current?.heading ?? null,
    recordedAt,
  };
  return current ? riders.map((r) => (r.id === next.id ? next : r)) : [...riders, next];
}

export const isStale = (recordedAt: string, now = Date.now()) => now - new Date(recordedAt).getTime() > STALE_AFTER_MS;
