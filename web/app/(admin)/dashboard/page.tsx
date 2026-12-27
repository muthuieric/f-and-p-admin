"use client";

import { Package } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "@/components/common/states";
import { useUrlParams } from "@/hooks/use-list";
import { useApi } from "@/lib/api";
import { formatAgo } from "@/lib/format";
import { useRealtime } from "@/lib/realtime";
import { cn } from "@/lib/utils";
import type { DashboardStats } from "@/types";

const RANGES = [["today", "Today"], ["week", "7 days"], ["month", "Month"], ["", "All time"]] as const;

function Stat({ label, value, note, href, urgent }: { label: string; value: number; note: string; href: string; urgent?: boolean }) {
  return (
    <Link href={href} className={cn("rounded-lg border bg-white p-4 hover:border-blue-700", urgent ? "border-red-700" : "border-slate-300")}>
      <p className="text-sm font-medium text-slate-700">{label}</p>
      <p className={cn("mt-1 text-3xl font-bold tabular-nums", urgent ? "text-red-800" : "text-slate-950")}>{value.toLocaleString("en-KE")}</p>
      <p className="mt-1 text-xs text-slate-600">{note}</p>
    </Link>
  );
}

function Capacity({ label, part, total }: { label: string; part: number; total: number }) {
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-slate-700">{label}</span>
        <span className="font-semibold tabular-nums">{part} of {total}</span>
      </div>
      <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full bg-blue-700" style={{ width: `${total ? (part / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const url = useUrlParams();
  const range = url.get("range");
  const { data, error, mutate } = useApi<DashboardStats>(`/dashboard/stats?range=${range || "all"}`, { refreshInterval: 60_000, keepPreviousData: true });
  useRealtime({ shipment_update: () => void mutate(), payment_update: () => void mutate() });

  const query = range ? `&range=${range}` : "";
  return (
    <>
      <PageHeader title="Dashboard">
        <div role="group" aria-label="Period" className="flex rounded-md border border-slate-300 bg-white p-0.5">
          {RANGES.map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={range === value}
              onClick={() => url.set({ range: value })}
              className={cn("rounded px-3 py-1.5 text-sm font-medium", range === value ? "bg-slate-950 text-white" : "text-slate-700 hover:bg-slate-100")}
            >
              {label}
            </button>
          ))}
        </div>
      </PageHeader>

      {!data && error ? (
        <ErrorState error={error} onRetry={() => void mutate()} />
      ) : !data ? (
        <div role="status" aria-label="Loading dashboard" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}
          <Skeleton className="h-80 sm:col-span-2 xl:col-span-4" />
        </div>
      ) : (
        <div className="space-y-4">
          {error && <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950">Showing the last loaded numbers. {error.message}</p>}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Waiting for a driver" value={data.unassignedCount} note="Pending and unassigned, all time" href="/shipments?status=Pending&driverId=unassigned" urgent={data.unassignedCount > 0} />
            <Stat label="In transit" value={data.inTransitCount} note={`${data.pendingCount} pending pickup`} href={`/shipments?status=In+Transit${query}`} />
            <Stat label="Delivered" value={data.deliveredCount} note={data.totalShipments ? `${Math.round((data.deliveredCount / data.totalShipments) * 100)}% of ${data.totalShipments} shipments` : "No shipments in this period"} href={`/shipments?status=Delivered${query}`} />
            <Stat label="Failed" value={data.failedCount} note="Need a decision" href={`/shipments?status=Failed${query}`} urgent={data.failedCount > 0} />
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-3">
            <section className="overflow-hidden rounded-lg border border-slate-300 bg-white lg:col-span-2">
              <h2 className="border-b border-slate-200 px-4 py-3 font-semibold">Latest activity</h2>
              {data.recentShipments.length === 0 ? (
                <EmptyState icon={Package} title="No activity yet">Shipments appear here as they move.</EmptyState>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {data.recentShipments.map((s) => (
                    <li key={s.id}>
                      <Link href={`/shipments?open=${s.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50/60 focus-visible:-outline-offset-2">
                        <span className="min-w-0 flex-1">
                          <span className="block font-mono text-sm font-bold">{s.trackingNumber}</span>
                          <span className="block truncate text-sm text-slate-700">{s.destination}</span>
                        </span>
                        <StatusBadge status={s.status} />
                        <span className="hidden w-24 text-right text-xs text-slate-600 sm:block">{formatAgo(s.updatedAt)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="space-y-4 rounded-lg border border-slate-300 bg-white p-4">
              <h2 className="font-semibold">Capacity</h2>
              <Capacity label="Drivers active" part={data.activeDrivers} total={data.totalDrivers} />
              <Capacity label="Vehicles operational" part={data.operationalVehicles} total={data.totalVehicles} />
            </section>
          </div>
        </div>
      )}
    </>
  );
}
