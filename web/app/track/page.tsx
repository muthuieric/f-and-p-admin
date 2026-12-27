"use client";

import { Search } from "lucide-react";
import { Suspense, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, Skeleton, StatusBadge } from "@/components/common/states";
import { applyLocation, isStale, type LocationEvent } from "@/components/map/fleet";
import { MapView } from "@/components/map/MapProvider";
import type { MapMarker } from "@/components/map/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUrlParams } from "@/hooks/use-list";
import { useNow } from "@/hooks/use-now";
import { useApi } from "@/lib/api";
import { formatAgo, formatDateTime, formatDistance, formatDuration } from "@/lib/format";
import { useRealtime } from "@/lib/realtime";
import { cn } from "@/lib/utils";
import type { LatLng, RiderPosition, RoutePlan, ShipmentStatus } from "@/types";

interface Tracking {
  trackingNumber: string;
  status: ShipmentStatus;
  destination: string;
  packageType: string | null;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
  arrivedAt: string | null;
  deliveredAt: string | null;
  destinationPoint: LatLng | null;
  rider: RiderPosition | null;
  route: RoutePlan | null;
}

const STEPS: ShipmentStatus[] = ["Pending", "Collected", "Warehouse", "In Transit", "Delivered"];
const STEP_LABELS = ["Booked", "Collected", "At warehouse", "On the way", "Delivered"];

function headline(s: Tracking, live: boolean) {
  if (s.status === "Delivered") return `Delivered ${formatDateTime(s.deliveredAt ?? s.updatedAt)}`;
  if (s.status === "Failed") return "Delivery wasn't completed";
  if (s.status === "In Transit") {
    if (s.arrivedAt) return "Your rider has arrived";
    if (s.route && live) return `${s.route.estimated ? "About " : ""}${formatDuration(s.route.durationS)} away`;
    return "On the way";
  }
  return { Pending: "Waiting for pickup", Collected: "Collected from the sender", Warehouse: "At our warehouse" }[s.status];
}

function Result({ number }: { number: string }) {
  const path = `/track/${encodeURIComponent(number)}`;
  const { data: s, error, isLoading, mutate } = useApi<Tracking>(path, {
    refreshInterval: (latest) => (latest?.status === "In Transit" ? 20_000 : 0),
  });
  const now = useNow(15_000);
  useRealtime(
    {
      newLocation: (e: LocationEvent) =>
        void mutate((current) => {
          if (!current) return current;
          const [rider] = applyLocation(current.rider ? [{ ...current.rider, id: "rider", name: "Rider" }] : [], { ...e, driverId: "rider" });
          return { ...current, rider };
        }, { revalidate: false }),
      shipment_update: () => void mutate(),
    },
    { trackingNumber: s?.trackingNumber, enabled: Boolean(s) && s?.status !== "Delivered" },
  );

  if (!s && error) {
    return error.status === 404 ? (
      <EmptyState icon={Search} title={`No shipment found for ${number}`}>Check the number on your receipt or message, then try again.</EmptyState>
    ) : (
      <ErrorState error={error} onRetry={() => void mutate()} />
    );
  }
  if (!s || isLoading) return <div role="status" aria-label="Loading" className="space-y-4 p-6"><Skeleton className="h-8 w-56" /><Skeleton className="h-14" /><Skeleton className="h-72" /></div>;

  const live = Boolean(s.rider && !isStale(s.rider.recordedAt, now));
  const step = STEPS.indexOf(s.status);
  const showMap = s.status === "In Transit" && (s.rider || s.destinationPoint);
  const markers: MapMarker[] = [
    ...(s.destinationPoint ? [{ id: "destination", kind: "destination" as const, position: s.destinationPoint, label: "Delivery address" }] : []),
    ...(s.rider ? [{ id: "rider", kind: "rider" as const, position: s.rider, heading: s.rider.heading, stale: !live, label: `Rider, ${formatAgo(s.rider.recordedAt, now)}` }] : []),
  ];

  return (
    <article>
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono font-bold">{s.trackingNumber}</span>
          <StatusBadge status={s.status} />
        </div>
        <div aria-live="polite">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">{headline(s, live)}</h2>
          <p className="mt-1 text-slate-700">
            {s.status === "Failed" && s.failureReason ? `${s.failureReason}. ` : ""}
            To {s.destination}
            {s.route && live && !s.arrivedAt && ` · ${formatDistance(s.route.distanceM)} to go`}
          </p>
        </div>
        {step >= 0 && (
          <ol className="grid grid-cols-5 gap-1.5">
            {STEP_LABELS.map((label, i) => (
              <li key={label} aria-current={i === step ? "step" : undefined} className={cn("border-t-4 pt-2 text-xs sm:text-sm", i <= step ? "border-blue-700 text-slate-900" : "border-slate-300 text-slate-600", i === step && "font-semibold")}>
                {label}
              </li>
            ))}
          </ol>
        )}
      </div>
      {showMap && (
        <div className="relative h-80 border-t border-slate-300 sm:h-96">
          <MapView
            label="Where your delivery is"
            markers={markers}
            circles={s.destinationPoint ? [{ id: "arrival", center: s.destinationPoint, radiusM: 150 }] : []}
            lines={s.route && live ? [{ id: "route", path: s.route.path, dashed: s.route.estimated }] : []}
            focus={{ key: `${s.trackingNumber}:${markers.length}`, points: markers.map((m) => m.position) }}
          />
          <p role="status" className={cn("absolute right-3 top-3 z-10 rounded-md border bg-white px-3 py-1.5 text-sm font-medium shadow", live ? "border-emerald-700 text-emerald-900" : "border-slate-400 text-slate-800")}>
            {!s.rider ? "Waiting for the rider's location" : live ? "Live" : `Last known position, ${formatAgo(s.rider.recordedAt, now)}`}
          </p>
        </div>
      )}
      <p className="border-t border-slate-200 px-5 py-3 text-sm text-slate-600 sm:px-6">
        Booked {formatDateTime(s.createdAt)}. Last update {formatDateTime(s.updatedAt)}.
      </p>
    </article>
  );
}

function Track() {
  const url = useUrlParams();
  const number = url.get("number");
  const [text, setText] = useState(number);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    url.set({ number: text.trim().toUpperCase() });
  };
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight text-slate-950">Track your shipment</h1>
      <form onSubmit={submit} className="mt-5 flex gap-2">
        <label htmlFor="number" className="sr-only">Tracking number</label>
        <Input id="number" required value={text} onChange={(e) => setText(e.target.value)} placeholder="FP…" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={30} className="h-12 bg-white font-mono text-lg uppercase" />
        <Button type="submit" className="h-12 px-6 text-base">Track</Button>
      </form>
      <div className="mt-6 overflow-hidden rounded-lg border border-slate-300 bg-white">
        {number ? <Result key={number} number={number} /> : <EmptyState icon={Search} title="Enter your tracking number">It starts with FP and is on your receipt or shipping label.</EmptyState>}
      </div>
    </div>
  );
}

export default function TrackPage() {
  return <Suspense><Track /></Suspense>;
}
