"use client";

import { Store } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar, focusSearch } from "@/components/common/FilterBar";
import { FormDialog, TextField, fieldError } from "@/components/common/form";
import { PageHeader } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useList } from "@/hooks/use-list";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { useApiClient } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import type { Customer } from "@/types";

const account = (c: Customer) => (!c.accountEnabled ? "Pays each time" : c.accountLimit == null ? "Monthly, no limit" : `Monthly, up to ${formatMoney(c.accountLimit)}`);

function AccountForm({ customer, onClose, onSaved }: { customer: Customer; onClose: () => void; onSaved: () => void }) {
  const api = useApiClient();
  const [enabled, setEnabled] = useState(customer.accountEnabled);
  const [limit, setLimit] = useState(customer.accountLimit == null ? "" : String(customer.accountLimit));
  const save = async () => {
    await api.put(`/customers/${customer.id}`, { accountEnabled: enabled, accountLimit: limit === "" ? null : Number(limit) });
    toast.success("Saved");
    onSaved();
  };
  return (
    <FormDialog open onClose={onClose} onSubmit={save} title={customer.shopName} description="With a monthly account, they book now and pay one statement after the end of the month." submitLabel="Save">
      {(error) => (
        <div className="space-y-4">
          <label className="flex items-center gap-3 font-semibold"><input type="checkbox" className="size-5 accent-ink" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Monthly account</label>
          <TextField label="Most they may owe (KES)" type="number" inputMode="numeric" min={0} step={1} disabled={!enabled} hint="Leave empty for no limit." value={limit} onChange={setLimit} error={fieldError(error, "accountLimit")} />
        </div>
      )}
    </FormDialog>
  );
}

export default function CustomersPage() {
  const list = useList<Customer>("/customers", ["q"]);
  const [editing, setEditing] = useState<Customer | null>(null);
  useShortcuts({ "/": focusSearch });
  const edit = (c: Customer) => <Button variant="outline" size="sm" onClick={() => setEditing(c)}>Account</Button>;
  return (
    <>
      <PageHeader title="Customers" description="Everyone who books from the portal." />
      <DataTable
        list={list}
        caption="Customers"
        empty={{ icon: Store, title: "No customers yet", hint: "They appear here after their first visit to the portal." }}
        filters={<FilterBar list={list} searchLabel="Search name, email or phone" />}
        columns={[
          { header: "Customer", cell: (c) => <><p className="font-semibold">{c.shopName}</p><p className="text-xs text-stone-600">Since {formatDate(c.createdAt)}</p></> },
          { header: "Contact", cell: (c) => <><p>{c.phone ?? "No phone"}</p><p className="text-xs text-stone-600">{c.email}</p></> },
          { header: "Shipments", className: "text-right tabular-nums", cell: (c) => c._count.shipments.toLocaleString("en-KE") },
          { header: "Payment", cell: account },
          { header: "Actions", srOnly: true, className: "text-right", cell: edit },
        ]}
        card={(c) => <div className="flex items-start justify-between gap-3 text-sm"><div className="min-w-0"><p className="text-base font-semibold">{c.shopName}</p><p className="truncate text-stone-700">{c.phone ?? c.email}</p><p className="text-stone-700">{c._count.shipments} shipments. {account(c)}</p></div>{edit(c)}</div>}
      />
      {editing && <AccountForm key={editing.id} customer={editing} onClose={() => setEditing(null)} onSaved={() => void list.mutate()} />}
    </>
  );
}
