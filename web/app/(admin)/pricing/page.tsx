"use client";

import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { TextField, fieldError } from "@/components/common/form";
import { ErrorState, PageHeader, Skeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useApi, useApiClient } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { errorMessage } from "@/lib/http";
import { priceOf } from "@/lib/pricing";
import type { PricingRules, RiderPayRules } from "@/types";

const FIELDS: { key: Exclude<keyof PricingRules, "enabled">; label: string; hint?: string; step?: number }[] = [
  { key: "base", label: "Base price (KES)", hint: "Charged for every shipment." },
  { key: "minimum", label: "Lowest price (KES)", hint: "No shipment costs less than this." },
  { key: "includedKm", label: "Distance included (km)", hint: "Covered by the base price.", step: 0.1 },
  { key: "perKm", label: "Each extra km (KES)" },
  { key: "includedKg", label: "Weight included (kg)", hint: "Covered by the base price.", step: 0.1 },
  { key: "perKg", label: "Each extra kg (KES)", hint: "Part of a kg counts as a whole one." },
  { key: "roundTo", label: "Round up to the nearest (KES)", hint: "For example 10 or 50." },
];
const EXAMPLES = [{ km: 3, kg: 1 }, { km: 10, kg: 5 }, { km: 25, kg: 20 }];

function PricingForm({ rules, onSaved }: { rules: PricingRules; onSaved: (r: PricingRules) => void }) {
  const api = useApiClient();
  const [enabled, setEnabled] = useState(rules.enabled);
  const [text, setText] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.key, String(rules[f.key])])) as Record<(typeof FIELDS)[number]["key"], string>);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const next = { enabled, ...Object.fromEntries(FIELDS.map((f) => [f.key, Number(text[f.key] || 0)])) } as PricingRules;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(await api.put<PricingRules>("/settings/pricing", next));
      toast.success(next.enabled ? "Prices saved. New bookings use them now." : "Saved. Automatic prices are off.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-5 rounded-2xl bg-white p-5">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="mt-1 size-5 accent-ink" />
          <span>
            <span className="block font-semibold">Set prices automatically</span>
            <span className="text-sm text-stone-700">Works when both addresses are pinned on the map. A price typed by dispatch always wins.</span>
          </span>
        </label>
        <div className="grid gap-4 border-t border-stone-200 pt-5 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <TextField key={f.key} label={f.label} hint={f.hint} type="number" inputMode="decimal" required min={f.key === "roundTo" ? 1 : 0} step={f.step ?? 1} value={text[f.key]} onChange={(v) => setText((t) => ({ ...t, [f.key]: v }))} error={fieldError(error, f.key)} />
          ))}
        </div>
        {error != null && <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-900">{errorMessage(error)}</p>}
        <Button type="submit" disabled={busy}>{busy && <Loader2 aria-hidden className="animate-spin" />} Save prices</Button>
      </div>
      <section aria-label="Examples" className="h-fit rounded-2xl bg-ink p-5 text-white">
        <h2 className="font-semibold">What customers would pay</h2>
        <dl className="mt-3 divide-y divide-white/15">
          {EXAMPLES.map(({ km, kg }) => (
            <div key={km} className="flex items-baseline justify-between py-3">
              <dt className="text-sm text-stone-300">{km} km, {kg} kg</dt>
              <dd className="font-display text-3xl tabular-nums">{formatMoney(priceOf(next, km, kg))}</dd>
            </div>
          ))}
        </dl>
      </section>
    </form>
  );
}

function RiderPayForm({ rules }: { rules: RiderPayRules }) {
  const api = useApiClient();
  const [enabled, setEnabled] = useState(rules.enabled);
  const [text, setText] = useState({ perDelivery: String(rules.perDelivery), includedKm: String(rules.includedKm ?? 0), perKm: String(rules.perKm ?? 0) });
  const set = (key: keyof typeof text) => (value: string) => setText((t) => ({ ...t, [key]: value }));
  const next: RiderPayRules = { enabled, perDelivery: Number(text.perDelivery || 0), includedKm: Number(text.includedKm || 0), perKm: Number(text.perKm || 0) };
  const example = next.perDelivery + Math.round(Math.max(0, 10 - next.includedKm) * next.perKm);
  const save = (e: FormEvent) => {
    e.preventDefault();
    void api.put("/settings/rider-pay", next).then(() => toast.success("Rider pay saved")).catch((error) => void toast.error("Not saved", { description: errorMessage(error) }));
  };
  return (
    <form onSubmit={save} className="mt-4 space-y-4 rounded-2xl bg-white p-5">
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="mt-1 size-5 accent-ink" />
        <span><span className="block font-semibold">Pay riders for each delivery</span><span className="text-sm text-stone-700">Riders see their weekly total in the app. Jobs that are already delivered keep the old rate.</span></span>
      </label>
      <div className="grid gap-4 border-t border-stone-200 pt-4 sm:grid-cols-3">
        <TextField label="For each delivery (KES)" type="number" inputMode="numeric" required min={0} step={1} value={text.perDelivery} onChange={set("perDelivery")} />
        <TextField label="Distance included (km)" type="number" inputMode="decimal" required min={0} step={0.1} hint="Covered by the amount per delivery." value={text.includedKm} onChange={set("includedKm")} />
        <TextField label="Each extra km (KES)" type="number" inputMode="numeric" required min={0} step={1} hint="Leave at 0 to pay the same for any distance." value={text.perKm} onChange={set("perKm")} />
      </div>
      <p aria-live="polite" className="text-sm text-stone-700">A 10 km delivery pays the rider <strong className="text-ink">{formatMoney(example)}</strong>. Distance is by road from pickup to delivery. If either address isn&apos;t on the map, only the fixed amount is paid.</p>
      <Button type="submit">Save rider pay</Button>
    </form>
  );
}

export default function PricingPage() {
  const riders = useApi<RiderPayRules>("/settings/rider-pay", { revalidateOnFocus: false });
  const { data, error, mutate } = useApi<PricingRules>("/settings/pricing", { revalidateOnFocus: false });
  return (
    <>
      <PageHeader title="Prices" description="Shipments that are already booked keep their price." />
      {data ? <PricingForm rules={data} onSaved={(r) => void mutate(r, { revalidate: false })} /> : error ? <ErrorState error={error} onRetry={() => void mutate()} /> : <Skeleton className="h-96" />}
      {riders.data && <RiderPayForm rules={riders.data} />}
    </>
  );
}
