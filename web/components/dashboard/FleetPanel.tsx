"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { ErrorState, Skeleton } from "@/components/common/states";
import { isStale } from "@/components/map/fleet";
import { fleetMarkers, useFleet } from "@/components/map/fleet-view";
import { MapView } from "@/components/map/MapProvider";
import { useNow } from "@/hooks/use-now";

/** The live map, small. It loads by itself, so a map problem never hides the numbers. */
export function FleetPanel({ className }: { className?: string }) {
  const { data, error, mutate } = useFleet();
  const now = useNow(30_000);
  const markers = useMemo(() => (data ? fleetMarkers(data, now) : []), [data, now]);
  const live = data?.riders.filter((r) => !isStale(r.recordedAt, now)).length ?? 0;
  const points = data ? (data.riders.length ? data.riders : data.stops) : [];

  return (
    <section aria-label="Live map" className={`relative isolate overflow-hidden rounded-2xl bg-white ${className ?? ""}`}>
      {!data && error ? (
        <ErrorState title="The map couldn't be loaded" error={error} onRetry={() => void mutate()} />
      ) : !data ? (
        <Skeleton className="h-full rounded-none" />
      ) : (
        <>
          <MapView label="Riders and open drop-offs" cluster markers={markers} focus={{ key: "fleet", points }} />
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-end justify-between gap-3">
            <p className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white">
              <span aria-hidden className={`size-2.5 rounded-full ${live ? "bg-emerald-400" : "bg-stone-500"}`} />
              {live} of {data.riders.length} riders live, {data.stops.length} drop-offs
            </p>
            <Link href="/live-map" className="pointer-events-auto mb-4 flex items-center gap-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-ink hover:bg-brand-hover">
              Open map <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
