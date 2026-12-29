"use client";

import { CreditCard } from "lucide-react";
import Link from "next/link";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar, focusSearch, toOptions } from "@/components/common/FilterBar";
import { PageHeader, StatusBadge } from "@/components/common/states";
import { useList } from "@/hooks/use-list";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useRealtime } from "@/lib/realtime";
import type { Payment } from "@/types";

const Tracking = ({ p }: { p: Payment }) =>
  p.shipmentId ? (
    <Link href={`/shipments?open=${p.shipmentId}`} className="font-mono font-bold text-brand-strong underline underline-offset-2">
      {p.trackingNumber}
    </Link>
  ) : (
    <span className="font-mono">{p.trackingNumber} (deleted)</span>
  );

/** Pending for over an hour: M-Pesa has been asked several times by now. */
const unanswered = (p: Payment) => p.status === "Pending" && Date.parse(p.createdAt) < Date.now() - 3_600_000;

const Outcome = ({ p }: { p: Payment }) => (
  <>
    <StatusBadge status={p.status} />
    {p.status === "Failed" && p.resultDesc && <p className="mt-1 max-w-56 text-xs text-stone-700">{p.resultDesc}</p>}
    {p.status === "Paid" && !p.mpesaReceipt && <p className="mt-1 max-w-56 text-xs font-medium text-amber-900">M-Pesa confirmed it, but sent no receipt. Find it in your M-Pesa statement.</p>}
    {unanswered(p) && <p className="mt-1 max-w-56 text-xs font-medium text-amber-900">No answer from M-Pesa. Check your M-Pesa statement.</p>}
    {p.status === "Mismatch" && <p className="mt-1 max-w-56 text-xs font-medium text-red-900">{p.resultDesc?.startsWith("Paid twice") ? p.resultDesc : `Received ${formatMoney(p.amountPaid)}`}</p>}
  </>
);

export default function PaymentsPage() {
  const list = useList<Payment>("/payments", ["q", "status"]);
  useShortcuts({ "/": focusSearch });
  useRealtime({ payment_update: () => void list.mutate() });
  return (
    <>
      <PageHeader title="Payments" description="Every M-Pesa prompt, including retries. Mismatch means the wrong amount was received, or it was paid twice. Prompts with no answer are checked with M-Pesa automatically." />
      <DataTable
        list={list}
        caption="Payments"
        empty={{ icon: CreditCard, title: "No payments yet", hint: "They appear here when a customer or rider starts an M-Pesa payment." }}
        filters={<FilterBar list={list} searchLabel="Search tracking number, receipt or phone" filters={[{ name: "status", label: "Status", options: [{ value: "Check", label: "Needs checking" }, ...toOptions(["Pending", "Paid", "Failed", "Mismatch"])] }]} />}
        columns={[
          { header: "Shipment", cell: (p) => <Tracking p={p} /> },
          { header: "Status", cell: (p) => <Outcome p={p} /> },
          { header: "Amount", className: "text-right tabular-nums", cell: (p) => <span className="font-semibold">{formatMoney(p.amount)}</span> },
          { header: "Receipt", cell: (p) => <span className="font-mono">{p.mpesaReceipt ?? "None"}</span> },
          { header: "Phone", cell: (p) => p.phoneNumber },
          { header: "Requested", cell: (p) => formatDateTime(p.createdAt) },
        ]}
        card={(p) => (
          <div className="space-y-1.5 text-sm">
            <p className="flex justify-between"><Tracking p={p} /> <span className="font-semibold">{formatMoney(p.amount)}</span></p>
            <Outcome p={p} />
            <p className="text-stone-700">{formatDateTime(p.createdAt)}{p.mpesaReceipt && ` · ${p.mpesaReceipt}`}</p>
          </div>
        )}
      />
    </>
  );
}
