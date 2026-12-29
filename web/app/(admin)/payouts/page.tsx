"use client";

import { HandCoins } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar } from "@/components/common/FilterBar";
import { FormDialog, TextField } from "@/components/common/form";
import { ErrorState, PageHeader, Skeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useList } from "@/hooks/use-list";
import { useApi, useApiClient } from "@/lib/api";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import type { Payout, PayoutDue } from "@/types";

function Record({ due, onClose, onDone }: { due: PayoutDue; onClose: () => void; onDone: () => void }) {
  const api = useApiClient();
  const [reference, setReference] = useState("");
  const save = async () => {
    await api.post("/payouts", { customerId: due.id, shipmentIds: due.shipments.map((s) => s.id), reference });
    toast.success(`${formatMoney(due.amount)} to ${due.shopName} recorded`);
    onDone();
  };
  return (
    <FormDialog open onClose={onClose} onSubmit={save} title={`Pay ${due.shopName}`} description="Send the money yourself first. This only records that you did." submitLabel="I have sent it">
      {() => (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-ground/60 p-4 text-sm">
            <div><dt className="text-stone-700">Amount</dt><dd className="font-display text-3xl">{formatMoney(due.amount)}</dd></div>
            <div><dt className="text-stone-700">Send to</dt><dd className="mt-1 text-lg font-bold">{due.phone ?? "No phone given"}</dd></div>
          </dl>
          <ul className="max-h-48 divide-y divide-stone-200 overflow-y-auto text-sm">
            {due.shipments.map((s) => <li key={s.id} className="flex justify-between gap-3 py-2"><span><span className="font-mono font-semibold">{s.trackingNumber}</span> <span className="text-stone-600">{formatDate(s.deliveredAt)}</span></span><span className="tabular-nums">{formatMoney(s.amount)}</span></li>)}
          </ul>
          <TextField label="M-Pesa or bank reference" required maxLength={60} value={reference} onChange={setReference} />
        </div>
      )}
    </FormDialog>
  );
}

export default function PayoutsPage() {
  const { data, error, mutate } = useApi<PayoutDue[]>("/payouts/due");
  const list = useList<Payout>("/payouts", ["q"]);
  const [paying, setPaying] = useState<PayoutDue | null>(null);
  const total = data?.reduce((n, d) => n + d.amount, 0) ?? 0;
  return (
    <>
      <PageHeader title="Shop payouts" description="Money riders collected for shops. It belongs to them, not to you." />
      <section aria-label="To pay" className="mb-6 rounded-2xl bg-white p-5">
        {!data ? error ? <ErrorState error={error} onRetry={() => void mutate()} /> : <Skeleton className="h-24" /> : !data.length ? <p className="text-stone-700">Every shop has been paid.</p> : (
          <>
            <p className="font-display text-4xl tabular-nums">{formatMoney(total)}</p><p className="text-sm text-stone-700">to send to {data.length} {data.length === 1 ? "shop" : "shops"}</p>
            <ul className="mt-3 divide-y divide-stone-200">
              {data.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span><span className="font-semibold">{d.shopName}</span><span className="block text-sm text-stone-700">{d.shipments.length} delivered, {d.phone ?? "no phone given"}</span></span>
                  <span className="flex items-center gap-4"><span className="text-lg font-bold tabular-nums">{formatMoney(d.amount)}</span><Button onClick={() => setPaying(d)}>Record payment</Button></span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <h2 className="mb-3 text-lg font-bold">Already sent</h2>
      <DataTable
        list={list}
        caption="Payouts"
        empty={{ icon: HandCoins, title: "Nothing sent yet" }}
        filters={<FilterBar list={list} searchLabel="Search shop or reference" />}
        columns={[
          { header: "Shop", cell: (p) => <span className="font-semibold">{p.customer?.shopName}</span> },
          { header: "Sent", className: "text-right tabular-nums", cell: (p) => formatMoney(p.amount) },
          { header: "Our prices kept", className: "text-right tabular-nums", cell: (p) => formatMoney(p.fees) },
          { header: "Shipments", className: "text-right tabular-nums", cell: (p) => p.count },
          { header: "Reference", cell: (p) => <span className="font-mono">{p.reference}</span> },
          { header: "Recorded", cell: (p) => formatDateTime(p.createdAt) },
        ]}
        card={(p) => <div className="text-sm"><p className="flex justify-between text-base font-semibold"><span>{p.customer?.shopName}</span>{formatMoney(p.amount)}</p><p className="text-stone-700">{p.count} shipments, <span className="font-mono">{p.reference}</span>, {formatDateTime(p.createdAt)}</p></div>}
      />
      {paying && <Record key={paying.id} due={paying} onClose={() => setPaying(null)} onDone={() => { void mutate(); void list.mutate(); }} />}
    </>
  );
}
