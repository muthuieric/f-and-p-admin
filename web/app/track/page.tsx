"use client";

import { Search } from "lucide-react";
import { Suspense, useState, type FormEvent } from "react";
import { Skyline } from "@/components/brand/Illustrations";
import { EmptyState, ErrorState, Skeleton, StatusBadge } from "@/components/common/states";
import { ReceiverPanel } from "@/components/track/ReceiverPanel";
import { applyLocation, isStale, type LocationEvent } from "@/components/map/fleet";
import { MapView } from "@/components/map/MapProvider";
import type { MapMarker } from "@/components/map/types";
import { Button } from "@/components/ui/button";
import { useUrlParams } from "@/hooks/use-list";
import { useNow } from "@/hooks/use-now";
import { useApi } from "@/lib/api";
import { formatAgo, formatDateTime, formatDistance, formatDuration } from "@/lib/format";
import { request } from "@/lib/http";
import { useRealtime } from "@/lib/realtime";
import { formatWindow } from "@/lib/slots";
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
  deliverFrom: string | null;
  deliverTo: string | null;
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

function Result({ number, receiverKey }: { number: string; receiverKey: string }) {
  // The key shows the exact point; without it, only the rider and the arrival time are shown
  const path = `/track/${encodeURIComponent(number)}${receiverKey ? `?key=${encodeURIComponent(receiverKey)}` : ""}`;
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
    return <div className="rounded-3xl bg-white">{error.status === 404 ? (
      <EmptyState icon={Search} title={`No shipment found for ${number}`}>Check the number on your receipt or message, then try again.</EmptyState>
    ) : (
      <ErrorState error={error} onRetry={() => void mutate()} />
    )}</div>;
  }
  if (!s || isLoading) return <div role="status" aria-label="Loading" className="space-y-4 rounded-3xl bg-white p-8"><Skeleton className="h-8 w-56" /><Skeleton className="h-14" /><Skeleton className="h-72" /></div>;

  const live = Boolean(s.rider && !isStale(s.rider.recordedAt, now));
  const step = STEPS.indexOf(s.status);
  const showMap = s.status === "In Transit" && (s.rider || s.destinationPoint);
  const markers: MapMarker[] = [
    ...(s.destinationPoint ? [{ id: "destination", kind: "destination" as const, position: s.destinationPoint, label: "Delivery address" }] : []),
    ...(s.rider ? [{ id: "rider", kind: "rider" as const, position: s.rider, heading: s.rider.heading, stale: !live, label: `Rider, ${formatAgo(s.rider.recordedAt, now)}` }] : []),
  ];

  const planned = !["Delivered", "Failed"].includes(s.status) ? formatWindow(s.deliverFrom, s.deliverTo) : null;
  return (
    <>
    {receiverKey && <ReceiverPanel number={s.trackingNumber} receiverKey={receiverKey} onChange={() => void mutate(request<Tracking>(path, { fresh: true }), { revalidate: false }).catch(() => undefined)} />}
    <article className={cn("grid overflow-hidden rounded-3xl bg-white", showMap && "lg:grid-cols-[25rem_1fr]")}>
      <div className="flex flex-col p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono font-bold">{s.trackingNumber}</span>
          <StatusBadge status={s.status} />
        </div>
        <div aria-live="polite" className="mt-5">
          <h2 className="font-display text-5xl text-ink">{headline(s, live)}</h2>
          <p className="mt-3 text-stone-700">
            {s.status === "Failed" && s.failureReason ? `${s.failureReason}. ` : ""}
            To {s.destination}
            {s.route && live && !s.arrivedAt && `, ${formatDistance(s.route.distanceM)} to go`}
          </p>
          {planned && <p className="mt-2 font-semibold">Planned for {planned}</p>}
        </div>
        {step >= 0 && (
          <ol className={cn("mt-8", !showMap && "sm:grid sm:grid-cols-5")}>
            {STEP_LABELS.map((label, i) => {
              const last = i === STEP_LABELS.length - 1;
              return (
                <li key={label} aria-current={i === step ? "step" : undefined} className={cn("relative flex gap-3 pb-6 last:pb-0", !showMap && "sm:flex-col sm:pb-0")}>
                  {!last && <span aria-hidden className={cn("absolute bottom-0 left-[0.6875rem] top-6 border-l-2", i < step ? "border-ink" : "border-dashed border-stone-400", !showMap && "sm:bottom-auto sm:left-6 sm:right-0 sm:top-[0.6875rem] sm:border-l-0 sm:border-t-2")} />}
                  <span aria-hidden className={cn("size-6 shrink-0 rounded-full border-2", i < step ? "border-ink bg-ink" : i === step ? "border-ink bg-brand ring-4 ring-brand/25" : "border-stone-400 bg-white")} />
                  <span className={cn(i === step ? "font-bold text-ink" : i < step ? "text-ink" : "text-stone-600")}>{label}</span>
                </li>
              );
            })}
          </ol>
        )}
        <p className="mt-auto pt-8 text-sm text-stone-600">
          Booked {formatDateTime(s.createdAt)}. Last update {formatDateTime(s.updatedAt)}.
        </p>
      </div>
      {showMap && (
        <div className="relative h-96 max-lg:order-first lg:h-auto lg:min-h-[34rem]">
          <MapView
            label="Where your delivery is"
            markers={markers}
            circles={s.destinationPoint ? [{ id: "arrival", center: s.destinationPoint, radiusM: 150 }] : []}
            lines={s.route && live ? [{ id: "route", path: s.route.path, dashed: s.route.estimated }] : []}
            focus={{ key: `${s.trackingNumber}:${markers.length}`, points: markers.map((m) => m.position) }}
          />
          <p role="status" className="absolute right-3 top-3 z-10 flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white">
            <span aria-hidden className={cn("size-2.5 rounded-full", live ? "bg-emerald-400" : "bg-stone-500")} />
            {!s.rider ? "Waiting for the rider's location" : live ? "Live" : `Last known position, ${formatAgo(s.rider.recordedAt, now)}`}
          </p>
        </div>
      )}
    </article>
    </>
  );
}

function Track() {
  const url = useUrlParams();
  const number = url.get("number").trim().toUpperCase();
  const [text, setText] = useState(number);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    url.set({ number: text.trim().toUpperCase(), key: null });
  };
  return (
    <>
      <div className={cn("relative overflow-hidden bg-brand", !number && "flex-1")}>
        {!number && <Skyline className="absolute inset-x-0 bottom-0 h-3/5 max-h-80 w-full text-[#f0480c]" />}
        <div className={cn("relative mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 sm:px-6 lg:px-8", number ? "py-8 pb-20 lg:flex-row lg:items-center lg:justify-between" : "max-w-3xl py-16 sm:py-24")}>
          <h1 className={cn("font-display uppercase", number ? "text-4xl sm:text-5xl" : "text-6xl sm:text-8xl")}>Where’s my parcel?</h1>
          <form onSubmit={submit} className="flex w-full max-w-xl gap-2 rounded-2xl bg-white p-2 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
            <label htmlFor="number" className="sr-only">Tracking number</label>
            <input id="number" required value={text} onChange={(e) => setText(e.target.value)} placeholder="Tracking number" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={30} className="h-12 min-w-0 flex-1 px-3 font-mono text-lg uppercase outline-none placeholder:font-sans placeholder:normal-case placeholder:text-stone-600" />
            <Button type="submit" size="lg" className="bg-ink text-white hover:bg-ink-raised">Track</Button>
          </form>
          {!number && <p className="font-medium">It starts with FP and is on your receipt or shipping label.</p>}
        </div>
      </div>
      {number && (
        <div className="relative mx-auto -mt-12 w-full max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <Result key={number} number={number} receiverKey={url.get("key")} />
        </div>
      )}
    </>
  );
}

export default function TrackPage() {
  return <Suspense><Track /></Suspense>;
}
