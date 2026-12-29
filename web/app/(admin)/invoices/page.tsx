"use client";

import { Download, FileText, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar, toOptions } from "@/components/common/FilterBar";
import { FormDialog, TextField } from "@/components/common/form";
import { PageHeader, StatusBadge } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useList } from "@/hooks/use-list";
import { useApiClient } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { errorMessage } from "@/lib/http";
import type { Invoice, InvoiceDetail } from "@/types";

const lastMonth = () => {
  const d = new Date(Date.now() + 3 * 3_600_000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
};
const monthName = (m: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));

export default function InvoicesPage() {
  const api = useApiClient();
  const list = useList<Invoice>("/invoices", ["q", "status"]);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const month = lastMonth();

  const run = async () => {
    setBusy(true);
    try {
      const { created, unpriced } = await api.post<{ created: number; unpriced: number }>("/invoices", { month });
      toast.success(created ? `${created} ${created === 1 ? "invoice" : "invoices"} made` : "There was nothing new to invoice");
      if (unpriced) toast.warning(`${unpriced} delivered ${unpriced === 1 ? "shipment has" : "shipments have"} no price`, { description: "Set their prices. They go on the next invoice." });
      void list.mutate();
    } catch (error) {
      toast.error("No invoices were made", { description: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  };
  const download = (i: Invoice) => Promise.all([api.get<InvoiceDetail>(`/invoices/${i.id}`), import("@/lib/pdf")]).then(([detail, pdf]) => pdf.saveInvoice(detail)).catch((error) => void toast.error("Not downloaded", { description: errorMessage(error) }));
  const actions = (i: Invoice) => (
    <span className="flex justify-end gap-2">
      <Button variant="outline" size="sm" onClick={() => void download(i)}><Download /> PDF</Button>
      {i.status === "Unpaid" && <Button size="sm" onClick={() => { setReference(""); setPaying(i); }}>Mark paid</Button>}
    </span>
  );
  return (
    <>
      <PageHeader title="Invoices" description="For customers with a monthly account. These are statements, not KRA tax invoices.">
        <Button disabled={busy} onClick={() => void run()}>{busy && <Loader2 aria-hidden className="animate-spin" />} Make invoices for {monthName(month)}</Button>
      </PageHeader>
      <DataTable
        list={list}
        caption="Invoices"
        empty={{ icon: FileText, title: "No invoices yet", hint: "Give a customer a monthly account under Customers, then make invoices once the month is over." }}
        filters={<FilterBar list={list} searchLabel="Search number or customer" filters={[{ name: "status", label: "Status", options: toOptions(["Unpaid", "Paid"]) }]} />}
        columns={[
          { header: "Invoice", cell: (i) => <><p className="font-mono font-bold">{i.number}</p><p className="text-xs text-stone-600">{formatDate(i.createdAt)}</p></> },
          { header: "Customer", cell: (i) => i.customer?.shopName },
          { header: "Status", cell: (i) => <><StatusBadge status={i.status} />{i.reference && <p className="mt-1 font-mono text-xs">{i.reference}</p>}</> },
          { header: "Shipments", className: "text-right tabular-nums", cell: (i) => i.count },
          { header: "Total", className: "text-right font-semibold tabular-nums", cell: (i) => formatMoney(i.total) },
          { header: "Actions", srOnly: true, cell: actions },
        ]}
        card={(i) => <div className="space-y-2 text-sm"><p className="flex justify-between"><span className="font-mono font-bold">{i.number}</span><StatusBadge status={i.status} /></p><p>{i.customer?.shopName}, {formatMoney(i.total)}</p>{actions(i)}</div>}
      />
      <FormDialog open={Boolean(paying)} onClose={() => setPaying(null)} title={`${paying?.number} is paid`} description={`${paying?.customer?.shopName} paid ${formatMoney(paying?.total)}.`} submitLabel="Mark as paid"
        onSubmit={async () => { await api.put(`/invoices/${paying!.id}/paid`, { reference }); toast.success("Marked as paid"); void list.mutate(); }}>
        {() => <TextField label="M-Pesa or bank reference" required maxLength={60} value={reference} onChange={setReference} />}
      </FormDialog>
    </>
  );
}
