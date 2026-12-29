"use client";

import { Download, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { TextField } from "@/components/common/form";
import { ErrorState, PageHeader, Skeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useUrlParams } from "@/hooks/use-list";
import { useApi, useApiClient } from "@/lib/api";
import { formatDuration, formatMoney } from "@/lib/format";
import { errorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { Report } from "@/types";

const nairobiDay = (daysAgo = 0) => new Date(Date.now() + 3 * 3_600_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
const PRESETS = [["Today", 0], ["7 days", 6], ["30 days", 29]] as const;
const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "None yet");

const Panel = ({ title, children, className }: { title: string; children: ReactNode; className?: string }) => (
  <section className={cn("rounded-2xl bg-white p-5", className)}>
    <h2 className="mb-3 font-semibold">{title}</h2>
    {children}
  </section>
);
const Total = ({ label, value, note }: { label: string; value: string; note?: ReactNode }) => (
  <div className="rounded-2xl bg-white p-5">
    <p className="text-sm text-stone-700">{label}</p>
    <p className="font-display mt-1 text-4xl tabular-nums">{value}</p>
    {note && <p className="mt-1 text-sm text-stone-600">{note}</p>}
  </div>
);

function Results({ r }: { r: Report }) {
  const finished = r.delivered + r.failed;
  const most = Math.max(1, ...r.reasons.map((x) => x.count));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Total label="Delivered" value={r.delivered.toLocaleString("en-KE")} note={`${r.booked.toLocaleString("en-KE")} booked in this period`} />
        <Total label="Success rate" value={share(r.delivered, finished)} note={`${r.failed.toLocaleString("en-KE")} failed`} />
        <Total label="Late" value={r.late.toLocaleString("en-KE")} note={`After the agreed time, or ${r.lateHours} hours if none`} />
        <Total label="Our income by M-Pesa" value={formatMoney(r.collected)} note={r.paymentsToCheck ? <Link href="/payments?status=Check" className="font-semibold text-brand-strong underline">{r.paymentsToCheck} to check</Link> : r.goodsCollected ? `And ${formatMoney(r.goodsCollected)} for shops` : `${r.payments.toLocaleString("en-KE")} payments`} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <Panel title="Riders">
          {r.riders.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-stone-200 text-left text-xs text-stone-700">
                  <tr>{["Rider", "Delivered", "Failed", "Late", "Average time", "Rating", "Pay"].map((h, i) => <th key={h} scope="col" className={cn("whitespace-nowrap py-2 pr-4 font-semibold", i > 0 && "text-right")}>{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {r.riders.map((x) => (
                    <tr key={x.id ?? "none"}>
                      <th scope="row" className="py-3 pr-4 text-left font-semibold">{x.name ?? "No rider"}</th>
                      {[x.delivered, x.failed, x.late].map((n, i) => <td key={i} className="py-3 pr-4 text-right tabular-nums">{n.toLocaleString("en-KE")}</td>)}
                      <td className="whitespace-nowrap py-3 pr-4 text-right tabular-nums">{x.averageMinutes == null ? "Not known" : formatDuration(x.averageMinutes * 60)}</td>
                      <td className="py-3 pr-4 text-right tabular-nums">{x.rating ?? "None"}</td>
                      <td className="whitespace-nowrap py-3 pr-4 text-right tabular-nums">{x.pay ? formatMoney(x.pay) : "None"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-stone-600">Average time runs from accepting the job to delivering it.</p>
            </div>
          ) : <p className="text-sm text-stone-600">Nothing was delivered or failed in this period.</p>}
        </Panel>
        <Panel title="Why deliveries failed">
          {r.reasons.length ? (
            <ul className="space-y-3">
              {r.reasons.map((x) => (
                <li key={x.reason} className="text-sm">
                  <span className="flex justify-between gap-3"><span className="break-words font-medium">{x.reason}</span><span className="tabular-nums">{x.count}</span></span>
                  <span aria-hidden className="mt-1 block h-2 rounded-r bg-ink" style={{ width: `${(x.count / most) * 100}%` }} />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-stone-600">No failed deliveries in this period.</p>}
        </Panel>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const api = useApiClient();
  const url = useUrlParams();
  const [saving, setSaving] = useState(false);
  const from = url.get("from") || nairobiDay(6);
  const to = url.get("to") || nairobiDay();
  const query = `from=${from}&to=${to}`;
  const { data, error, mutate } = useApi<Report>(`/reports?${query}`, { keepPreviousData: true });

  const download = async () => {
    setSaving(true);
    try {
      await api.download(`/reports/shipments.csv?${query}`, `shipments-${from}-to-${to}.csv`);
    } catch (err) {
      toast.error("The file wasn't downloaded", { description: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Reports">
        <Button variant="outline" disabled={saving} onClick={() => void download()}>
          {saving ? <Loader2 aria-hidden className="animate-spin" /> : <Download />} Shipments booked (CSV)
        </Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4">
        <TextField label="From" type="date" max={to} value={from} onChange={(v) => v && url.set({ from: v, to })} />
        <TextField label="To" type="date" min={from} max={nairobiDay()} value={to} onChange={(v) => v && url.set({ from, to: v })} />
        {PRESETS.map(([label, days]) => <Button key={label} type="button" variant="outline" className="h-10" onClick={() => url.set({ from: nairobiDay(days), to: nairobiDay() })}>{label}</Button>)}
      </div>
      {error && !data ? <ErrorState error={error} onRetry={() => void mutate()} /> : data ? <Results r={data} /> : <Skeleton className="h-96" />}
    </>
  );
}
