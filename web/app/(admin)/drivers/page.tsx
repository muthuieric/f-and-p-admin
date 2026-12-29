"use client";

import { BellOff, Plus, UserRound } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog, RowMenu, useCrud } from "@/components/common/CrudPage";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar, focusSearch, toOptions } from "@/components/common/FilterBar";
import { FormDialog, SelectField, TextField, fieldError } from "@/components/common/form";
import { PageHeader, StatusBadge } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useList } from "@/hooks/use-list";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { formatAgo } from "@/lib/format";
import type { Driver, DriverStatus } from "@/types";

const STATUSES: DriverStatus[] = ["Active", "On Leave", "Inactive"];

function DriverForm({ open, driver, onClose, onSave }: { open: boolean; driver?: Driver; onClose: () => void; onSave: (body: unknown) => Promise<void> }) {
  const [form, setForm] = useState({ name: driver?.name ?? "", email: driver?.email ?? "", phone: driver?.phone ?? "", status: driver?.status ?? "Active" });
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  return (
    <FormDialog
      open={open}
      onClose={onClose}
      onSubmit={() => onSave(form)}
      title={driver ? `Edit ${driver.name}` : "Add driver"}
      description={driver ? "Inactive drivers can't use the driver app." : "The driver must sign up to the app with this email address."}
      submitLabel={driver ? "Save changes" : "Add driver"}
    >
      {(error) => (
        <div className="space-y-4">
          <TextField label="Full name" required maxLength={120} value={form.name} onChange={set("name")} error={fieldError(error, "name")} />
          <TextField label="Email" type="email" required value={form.email} onChange={set("email")} error={fieldError(error, "email")} />
          <TextField label="Phone" type="tel" required maxLength={30} value={form.phone} onChange={set("phone")} error={fieldError(error, "phone")} />
          <SelectField label="Status" value={form.status} onChange={set("status")} options={toOptions(STATUSES)} />
        </div>
      )}
    </FormDialog>
  );
}

/** Dispatch should phone these drivers about a new job: the app can't alert them. */
const noAlerts = (d: Driver) => d.linked && d.status !== "Inactive" && d.alertsOn === false;
const AlertsOff = () => <p className="flex items-center gap-1 text-xs font-semibold text-amber-900"><BellOff aria-hidden className="size-3.5" /> Job alerts are off</p>;

const lastSeen = (d: Driver) => (!d.linked ? "Not signed in yet" : d.lastLocationAt ? `Seen ${formatAgo(d.lastLocationAt)}` : "No location yet");

export default function DriversPage() {
  const list = useList<Driver>("/drivers/list-all", ["q", "status"]);
  const crud = useCrud("/drivers", list, (d) => d.name);
  useShortcuts({ "/": focusSearch });

  const menu = (d: Driver) => <RowMenu name={d.name} onEdit={() => crud.openForm(d)} onDelete={() => crud.askDelete(d)} />;
  const add = (
    <Button onClick={() => crud.openForm()}>
      <Plus /> Add driver
    </Button>
  );
  return (
    <>
      <PageHeader title="Drivers">{add}</PageHeader>
      <DataTable
        list={list}
        caption="Drivers"
        onOpen={crud.openForm}
        empty={{ icon: UserRound, title: "No drivers yet", hint: "Add your first driver to start assigning shipments.", action: add }}
        filters={<FilterBar list={list} searchLabel="Search name, email or phone" filters={[{ name: "status", label: "Status", options: toOptions(STATUSES) }]} />}
        columns={[
          { header: "Driver", cell: (d) => <><p className="font-semibold text-ink">{d.name}</p><p className="text-xs text-stone-600">{lastSeen(d)}</p>{noAlerts(d) && <AlertsOff />}</> },
          { header: "Contact", cell: (d) => <><p>{d.phone}</p><p className="text-xs text-stone-600">{d.email}</p></> },
          { header: "Vehicle", cell: (d) => d.vehicle ? <span className="font-mono font-medium">{d.vehicle.licensePlate}</span> : <span className="text-stone-600">None</span> },
          { header: "Status", cell: (d) => <StatusBadge status={d.status} /> },
          { header: "Actions", srOnly: true, className: "w-12 text-right", cell: menu },
        ]}
        card={(d) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1 text-sm">
              <p className="flex flex-wrap items-center gap-2 text-base font-semibold">{d.name} <StatusBadge status={d.status} /></p>
              <a href={`tel:${d.phone}`} className="block text-brand-strong underline">{d.phone}</a>
              <p className="truncate text-stone-700">{d.email}</p>
              <p className="text-stone-700">{d.vehicle?.licensePlate ?? "No vehicle"} · {lastSeen(d)}</p>
              {noAlerts(d) && <AlertsOff />}
            </div>
            {menu(d)}
          </div>
        )}
      />
      <DriverForm key={crud.form.key} open={crud.form.open} driver={crud.form.row} onClose={crud.closeForm} onSave={crud.save} />
      <ConfirmDialog open={Boolean(crud.deleting)} onClose={crud.cancelDelete} title={`Delete ${crud.deleting?.name}?`} confirmLabel="Delete driver" onConfirm={() => void crud.confirmDelete()}>
        This also deletes their location history, and can&apos;t be undone. To keep the history, set the driver to Inactive instead.
      </ConfirmDialog>
    </>
  );
}
