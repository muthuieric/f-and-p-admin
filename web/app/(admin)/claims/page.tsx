"use client";

import { ShieldQuestion } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar, toOptions } from "@/components/common/FilterBar";
import { Field, FormDialog, SelectField, TextField, fieldError } from "@/components/common/form";
import { PageHeader, StatusBadge } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useList } from "@/hooks/use-list";
import { useApiClient } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import type { Claim } from "@/types";

function Answer({ claim, onClose, onDone }: { claim: Claim; onClose: () => void; onDone: () => void }) {
  const api = useApiClient();
  const [status, setStatus] = useState("Approved");
  const [amount, setAmount] = useState(String(claim.amount));
  const [reply, setReply] = useState("");
  const save = async () => {
    await api.put(`/claims/${claim.id}`, { status, reply, approvedAmount: status === "Approved" ? Number(amount) : null });
    toast.success("The customer can see your answer");
    onDone();
  };
  return (
    <FormDialog open onClose={onClose} onSubmit={save} title={`${claim.type}: ${claim.shipment.trackingNumber}`} description={`${claim.customer?.shopName} asks for ${formatMoney(claim.amount)}. Value given when booking: ${claim.shipment.declaredValue == null ? "none" : formatMoney(claim.shipment.declaredValue)}.`} submitLabel="Send answer">
      {(error) => (
        <div className="space-y-4">
          <blockquote className="whitespace-pre-wrap rounded-xl bg-ground/60 p-4 text-sm">{claim.description}</blockquote>
          <Link href={`/shipments?open=${claim.shipmentId}`} className="text-sm font-semibold text-brand-strong underline">Open the shipment</Link>
          <SelectField label="Decision" value={status} onChange={setStatus} options={[{ value: "Approved", label: "Pay the customer" }, { value: "Rejected", label: "Don't pay" }]} />
          {status === "Approved" && <TextField label="Amount (KES)" type="number" required min={1} step={1} hint="Send the money yourself. This only records the decision." value={amount} onChange={setAmount} error={fieldError(error, "approvedAmount")} />}
          <Field label="Message to the customer">{(field) => <Textarea {...field} required maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} />}</Field>
        </div>
      )}
    </FormDialog>
  );
}

export default function ClaimsPage() {
  const list = useList<Claim>("/claims", ["q", "status"]);
  const [open, setOpen] = useState<Claim | null>(null);
  const action = (c: Claim) => c.status === "Open" ? <Button size="sm" onClick={() => setOpen(c)}>Answer</Button> : <span className="text-sm">{c.approvedAmount != null ? formatMoney(c.approvedAmount) : ""}</span>;
  return (
    <>
      <PageHeader title="Claims" description="Lost and damaged packages." />
      <DataTable
        list={list}
        caption="Claims"
        empty={{ icon: ShieldQuestion, title: "No claims", hint: "Customers report lost or damaged packages from the portal." }}
        filters={<FilterBar list={list} searchLabel="Search tracking number or customer" filters={[{ name: "status", label: "Status", options: toOptions(["Open", "Approved", "Rejected"]) }]} />}
        columns={[
          { header: "Shipment", cell: (c) => <><Link href={`/shipments?open=${c.shipmentId}`} className="font-mono font-bold text-brand-strong underline">{c.shipment.trackingNumber}</Link><p className="text-xs text-stone-600">{formatDate(c.createdAt)}</p></> },
          { header: "Customer", cell: (c) => c.customer?.shopName },
          { header: "Problem", className: "w-2/5", cell: (c) => <><span className="font-semibold">{c.type}</span><p className="line-clamp-2 text-stone-700">{c.description}</p></> },
          { header: "Asked for", className: "text-right tabular-nums", cell: (c) => formatMoney(c.amount) },
          { header: "Status", cell: (c) => <StatusBadge status={c.status} /> },
          { header: "Actions", srOnly: true, className: "text-right", cell: action },
        ]}
        card={(c) => <div className="space-y-2 text-sm"><p className="flex justify-between"><span className="font-mono font-bold">{c.shipment.trackingNumber}</span><StatusBadge status={c.status} /></p><p>{c.customer?.shopName}: {c.type}, {formatMoney(c.amount)}</p><p className="text-stone-700">{c.description}</p>{action(c)}</div>}
      />
      {open && <Answer key={open.id} claim={open} onClose={() => setOpen(null)} onDone={() => void list.mutate()} />}
    </>
  );
}
