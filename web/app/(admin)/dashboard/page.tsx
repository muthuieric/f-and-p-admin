"use client";

import { ArrowRight, Package } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "@/components/common/states";
import { DailyChart } from "@/components/dashboard/DailyChart";
import { FleetPanel } from "@/components/dashboard/FleetPanel";
import { useUrlParams } from "@/hooks/use-list";
import { useApi } from "@/lib/api";
import { formatAgo } from "@/lib/format";
import { useRealtime } from "@/lib/realtime";
import { SHIPMENT_STATUSES, STATUS_META } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { DashboardStats, ShipmentStatus } from "@/types";

const RANGES = [["today", "Today"], ["week", "7 days"], ["month", "Month"], ["", "All time"]] as const;

const panel = "rounded-2xl bg-white p-5";

/** What needs a person right now, with the way to deal with it. */
function Attention({ waiting, failed, query, className }: { waiting: number; failed: number; query: string; className?: string }) {
  return (
    <section aria-label="Needs attention" className={cn("flex flex-col rounded-2xl bg-ink p-6 text-white", className)}>
      <Link href="/shipments?status=Open&driverId=unassigned" className="group flex flex-1 flex-col rounded-lg focus-visible:outline-white">
        <span className={cn("font-display block text-[9rem]/[0.8] tabular-nums", waiting > 0 && "text-brand")}>{waiting.toLocaleString("en-KE")}</span>
        <span className="mt-5 text-lg font-semibold">{waiting ? "waiting for a driver" : "Every shipment has a driver"}</span>
        {waiting > 0 && (
          <span className="mt-6 flex items-center justify-between rounded-lg bg-brand px-4 py-3 font-semibold text-ink group-hover:bg-brand-hover xl:mt-auto">
            Assign drivers <ArrowRight aria-hidden className="size-5" />
          </span>
        )}
      </Link>
      <Link href={`/shipments?status=Failed${query}`} className="mt-6 flex items-center justify-between border-t border-white/15 pt-4 font-medium hover:underline focus-visible:outline-white">
        Failed deliveries
        <span className="font-display text-3xl tabular-nums">{failed.toLocaleString("en-KE")}</span>
      </Link>
    </section>
  );
}

/** One bar per stage in delivery order. One colour: the label says which stage it is. */
function Stages({ stats, query }: { stats: DashboardStats; query: string }) {
  const counts: Partial<Record<ShipmentStatus, number>> = stats.byStatus ?? { Pending: stats.pendingCount, "In Transit": stats.inTransitCount, Delivered: stats.deliveredCount, Failed: stats.failedCount };
  const rows = SHIPMENT_STATUSES.filter((s) => stats.byStatus || s in counts);
  const max = Math.max(1, ...rows.map((s) => counts[s] ?? 0));
  return (
    <ul className="-mx-2">
      {rows.map((status) => {
        const Icon = STATUS_META[status].icon;
        const n = counts[status] ?? 0;
        return (
          <li key={status}>
            <Link href={`/shipments?status=${encodeURIComponent(status)}${query}`} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-ground/60">
              <span className="flex items-center gap-2 font-medium">{Icon && <Icon aria-hidden className="size-4 text-stone-600" />}{status}</span>
              <span aria-hidden className="h-3"><span className="block h-full rounded-r bg-ink" style={{ width: `${(n / max) * 100}%` }} /></span>
              <span className="text-right font-semibold tabular-nums">{n.toLocaleString("en-KE")}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Capacity({ label, part, total, href }: { label: string; part: number; total: number; href: string }) {
  return (
    <Link href={href} className="block rounded-lg hover:underline">
      <span className="font-display text-5xl tabular-nums">{part}</span>
      <span className="text-lg text-stone-600"> of {total}</span>
      <span className="mt-1 block text-sm text-stone-700">{label}</span>
    </Link>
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
        <div role="group" aria-label="Period" className="flex rounded-xl bg-white p-1">
          {RANGES.map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={range === value}
              onClick={() => url.set({ range: value })}
              className={cn("rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors", range === value ? "bg-ink text-white" : "text-stone-700 hover:bg-ground")}
            >
              {label}
            </button>
          ))}
        </div>
      </PageHeader>

      {!data && error ? (
        <div className="rounded-2xl bg-white"><ErrorState error={error} onRetry={() => void mutate()} /></div>
      ) : !data ? (
        <div role="status" aria-label="Loading dashboard" className="grid gap-4 xl:grid-cols-3">
          <Skeleton className="h-96 xl:col-span-2" />
          <Skeleton className="h-96" />
          <Skeleton className="h-72 xl:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      ) : (
        <div className="space-y-4">
          {error && <p role="status" className="rounded-xl bg-amber-100 px-4 py-2.5 text-sm text-amber-950">Showing the last loaded numbers. {error.message}</p>}
          <div className="grid gap-4 xl:grid-cols-3">
            <Attention waiting={data.unassignedCount} failed={data.failedCount} query={query} className="xl:order-2" />
            <FleetPanel className="h-96 xl:order-1 xl:col-span-2" />
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-3">
            <div className="space-y-4 xl:col-span-2">
              {data.daily && (
                <section className={panel}>
                  <h2 className="text-lg font-bold">Last {data.daily.length} days</h2>
                  <DailyChart days={data.daily} />
                </section>
              )}
              <section className="overflow-hidden rounded-2xl bg-white">
                <h2 className="px-5 pb-2 pt-5 text-lg font-bold">Latest activity</h2>
                {data.recentShipments.length === 0 ? (
                  <EmptyState icon={Package} title="No activity yet">Shipments appear here as they move.</EmptyState>
                ) : (
                  <ul className="divide-y divide-stone-200">
                    {data.recentShipments.slice(0, 6).map((s) => (
                      <li key={s.id}>
                        <Link href={`/shipments?open=${s.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-ground/60 focus-visible:-outline-offset-2">
                          <span className="min-w-0 flex-1">
                            <span className="block font-mono text-sm font-bold">{s.trackingNumber}</span>
                            <span className="block truncate text-sm text-stone-700">{s.destination}</span>
                          </span>
                          <StatusBadge status={s.status} />
                          <span className="hidden w-24 text-right text-xs text-stone-600 sm:block">{formatAgo(s.updatedAt)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
            <div className="space-y-4">
              <section className={panel}>
                <h2 className="mb-2 flex items-baseline justify-between text-lg font-bold">
                  Shipments by stage
                  <span className="text-sm font-normal text-stone-600">{data.totalShipments.toLocaleString("en-KE")} in total</span>
                </h2>
                <Stages stats={data} query={query} />
              </section>
              <section aria-label="Capacity" className={cn(panel, "grid grid-cols-2 gap-4")}>
                <Capacity label="drivers active" part={data.activeDrivers} total={data.totalDrivers} href="/drivers" />
                <Capacity label="vehicles operational" part={data.operationalVehicles} total={data.totalVehicles} href="/vehicles" />
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
