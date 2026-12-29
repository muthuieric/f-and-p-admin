"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/common/states";
import { useApi } from "@/lib/api";
import { formatAgo } from "@/lib/format";
import { useRealtime } from "@/lib/realtime";
import type { FleetRider, FleetStop } from "@/types";
import { applyLocation, isStale, type LocationEvent } from "./fleet";
import type { MapMarker } from "./types";

export interface Fleet {
  riders: FleetRider[];
  stops: FleetStop[];
}

/** Rider positions and open drop-offs, kept live. */
export function useFleet() {
  const fleet = useApi<Fleet>("/locations/latest", { refreshInterval: 60_000 });
  const { mutate } = fleet;
  useRealtime({
    newLocation: (e: LocationEvent) => void mutate((current) => current && { ...current, riders: applyLocation(current.riders, e) }, { revalidate: false }),
    shipment_update: () => void mutate(),
  });
  return fleet;
}

export function fleetMarkers({ riders, stops }: Fleet, now: number, selected: string | null = null): MapMarker[] {
  return [
    ...stops.map((s): MapMarker => ({
      id: `stop:${s.id}`,
      kind: "stop",
      position: s,
      label: `${s.trackingNumber}, ${s.destination}`,
      selected: Boolean(selected && s.driverId === selected),
      popup: (
        <span className="block space-y-1">
          <Link href={`/shipments?open=${s.id}`} className="block font-mono font-bold">{s.trackingNumber}</Link>
          <span className="block">{s.destination}</span>
          <StatusBadge status={s.status} />
        </span>
      ),
    })),
    ...riders.map((r): MapMarker => ({
      id: `rider:${r.id}`,
      kind: "rider",
      position: r,
      heading: r.heading,
      stale: isStale(r.recordedAt, now),
      selected: r.id === selected,
      label: `${r.name}, ${formatAgo(r.recordedAt, now)}`,
    })),
  ];
}
