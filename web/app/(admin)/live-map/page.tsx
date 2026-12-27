"use client";

import { MapPinOff } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "@/components/common/states";
import { applyLocation, isStale, type LocationEvent } from "@/components/map/fleet";
import { MapView } from "@/components/map/MapProvider";
import type { MapMarker } from "@/components/map/types";
import { useNow } from "@/hooks/use-now";
import { useApi } from "@/lib/api";
import { formatAgo, formatDistance, formatDuration } from "@/lib/format";
import { useRealtime } from "@/lib/realtime";
import { cn } from "@/lib/utils";
import type { FleetRider, FleetStop, RoutePlan } from "@/types";

interface Fleet {
  riders: FleetRider[];
  stops: FleetStop[];
}

export default function LiveMapPage() {
  const { data, error, mutate } = useApi<Fleet>("/locations/latest", { refreshInterval: 60_000 });
  const [selected, setSelected] = useState<string | null>(null);
  const now = useNow(30_000);

  useRealtime({
    newLocation: (e: LocationEvent) => void mutate((fleet) => fleet && { ...fleet, riders: applyLocation(fleet.riders, e) }, { revalidate: false }),
    shipment_update: () => void mutate(),
  });

  const rider = data?.riders.find((r) => r.id === selected);
  const riderStops = useMemo(() => data?.stops.filter((s) => s.driverId && s.driverId === selected) ?? [], [data, selected]);
  // Next stop: the closest one that is on the way
  const next = rider && riderStops
    .filter((s) => s.status === "In Transit" && !s.arrivedAt)
    .sort((a, b) => Math.hypot(a.lat - rider.lat, a.lng - rider.lng) - Math.hypot(b.lat - rider.lat, b.lng - rider.lng))[0];
  // Three decimals is about 100 m, so small movements reuse the same route
  const at = (p: { lat: number; lng: number }) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;
  const { data: route } = useApi<RoutePlan>(rider && next && !isStale(rider.recordedAt, now) ? `/geo/route?from=${at(rider)}&to=${at(next)}` : null, { keepPreviousData: true, revalidateOnFocus: false });
  const showRoute = rider && next && route && !isStale(rider.recordedAt, now) ? route : null;

  const markers = useMemo<MapMarker[]>(() => {
    if (!data) return [];
    return [
      ...data.stops.map((s): MapMarker => ({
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
      ...data.riders.map((r): MapMarker => ({
        id: `rider:${r.id}`,
        kind: "rider",
        position: r,
        heading: r.heading,
        stale: isStale(r.recordedAt, now),
        selected: r.id === selected,
        label: `${r.name}, ${formatAgo(r.recordedAt, now)}`,
      })),
    ];
  }, [data, selected, now]);

  const focus = useMemo(() => {
    if (!data) return undefined;
    if (rider) return { key: `rider:${rider.id}`, points: [rider, ...riderStops] };
    return { key: "fleet", points: data.riders.length ? data.riders : data.stops };
  }, [data, rider, riderStops]);

  return (
    <div className="flex h-full min-h-[32rem] flex-col">
      <PageHeader title="Live map" description={data && `${data.riders.filter((r) => !isStale(r.recordedAt, now)).length} riders live, ${data.stops.length} open drop-offs on the map`} />
      {!data && error ? (
        <ErrorState error={error} onRetry={() => void mutate()} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col-reverse overflow-hidden rounded-lg border border-slate-300 bg-white lg:flex-row">
          <section aria-label="Riders" className="max-h-56 shrink-0 overflow-y-auto border-slate-300 max-lg:border-t lg:max-h-none lg:w-72 lg:border-r">
            {!data ? (
              <div className="space-y-2 p-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
            ) : data.riders.length === 0 ? (
              <EmptyState icon={MapPinOff} title="No rider positions yet">Riders appear when they open the driver app with location turned on.</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-200">
                {data.riders.map((r) => {
                  const stale = isStale(r.recordedAt, now);
                  const open = r.id === selected;
                  return (
                    <li key={r.id}>
                      <button type="button" aria-pressed={open} onClick={() => setSelected(open ? null : r.id)} className={cn("block w-full px-4 py-3 text-left hover:bg-blue-50/60 focus-visible:-outline-offset-2", open && "bg-blue-50")}>
                        <span className="flex items-center gap-2 font-semibold">
                          <span aria-hidden className={cn("size-2.5 rounded-full", stale ? "bg-slate-500" : "bg-emerald-600")} />
                          {r.name}
                        </span>
                        <span className="block text-sm text-slate-700">{stale ? "Last seen" : "Live,"} {formatAgo(r.recordedAt, now)}</span>
                        {open && (
                          <span className="mt-1 block text-sm text-slate-900">
                            {next && showRoute
                              ? `${showRoute.estimated ? "About " : ""}${formatDuration(showRoute.durationS)} (${formatDistance(showRoute.distanceM)}) to ${next.trackingNumber}`
                              : riderStops.length ? `${riderStops.length} open drop-offs` : "No pinned drop-offs"}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <div className="min-h-72 flex-1">
            <MapView
              label="Riders and open drop-offs"
              cluster
              markers={markers}
              focus={focus}
              lines={showRoute ? [{ id: "next", path: showRoute.path, dashed: showRoute.estimated }] : []}
              onMarkerClick={(id) => id.startsWith("rider:") && setSelected(id.slice(6))}
            />
          </div>
        </div>
      )}
    </div>
  );
}
