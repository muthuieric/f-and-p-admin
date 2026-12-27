"use client";

import { Plus, Truck } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog, RowMenu, useCrud } from "@/components/common/CrudPage";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar, focusSearch, toOptions } from "@/components/common/FilterBar";
import { FormDialog, SelectField, TextField, fieldError } from "@/components/common/form";
import { PageHeader, StatusBadge } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useList } from "@/hooks/use-list";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { useApi } from "@/lib/api";
import type { DriverOption, Vehicle, VehicleStatus } from "@/types";

const STATUSES: VehicleStatus[] = ["Operational", "Maintenance", "Decommissioned"];
const TYPES = ["Motorbike", "Van", "Pickup", "Truck", "Car"];

function VehicleForm({ open, vehicle, drivers, onClose, onSave }: { open: boolean; vehicle?: Vehicle; drivers: DriverOption[]; onClose: () => void; onSave: (body: unknown) => Promise<void> }) {
  const [form, setForm] = useState({ licensePlate: vehicle?.licensePlate ?? "", type: vehicle?.type ?? "Van", status: vehicle?.status ?? "Operational", driverId: vehicle?.driverId ?? "unassigned" });
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const options = drivers.map((d) => ({ value: d.id, label: d.name }));
  if (vehicle?.driver && !drivers.some((d) => d.id === vehicle.driverId)) options.push({ value: vehicle.driver.id, label: vehicle.driver.name });
  return (
    <FormDialog
      open={open}
      onClose={onClose}
      onSubmit={() => onSave({ ...form, driverId: form.driverId === "unassigned" ? null : form.driverId })}
      title={vehicle ? `Edit ${vehicle.licensePlate}` : "Add vehicle"}
      description="Each driver has one vehicle. Choosing a driver here takes them off their current one."
      submitLabel={vehicle ? "Save changes" : "Add vehicle"}
    >
      {(error) => (
        <div className="space-y-4">
          <TextField label="Number plate" required maxLength={20} placeholder="KDA 123A" value={form.licensePlate} onChange={set("licensePlate")} error={fieldError(error, "licensePlate")} />
          <SelectField label="Type" value={form.type} onChange={set("type")} options={toOptions(TYPES.includes(form.type) ? TYPES : [...TYPES, form.type])} />
          <SelectField label="Status" value={form.status} onChange={set("status")} options={toOptions(STATUSES)} />
          <SelectField label="Driver" value={form.driverId} onChange={set("driverId")} options={[{ value: "unassigned", label: "Unassigned" }, ...options]} />
        </div>
      )}
    </FormDialog>
  );
}

export default function VehiclesPage() {
  const list = useList<Vehicle>("/vehicles", ["q", "status"]);
  const { data: drivers = [] } = useApi<DriverOption[]>("/drivers/options");
  const crud = useCrud("/vehicles", list, (v) => v.licensePlate);
  useShortcuts({ "/": focusSearch });

  const menu = (v: Vehicle) => <RowMenu name={v.licensePlate} onEdit={() => crud.openForm(v)} onDelete={() => crud.askDelete(v)} />;
  const add = (
    <Button onClick={() => crud.openForm()}>
      <Plus /> Add vehicle
    </Button>
  );
  return (
    <>
      <PageHeader title="Vehicles">{add}</PageHeader>
      <DataTable
        list={list}
        caption="Vehicles"
        onOpen={crud.openForm}
        empty={{ icon: Truck, title: "No vehicles yet", hint: "Add your fleet so you can assign it to drivers.", action: add }}
        filters={<FilterBar list={list} searchLabel="Search plate, type or driver" filters={[{ name: "status", label: "Status", options: toOptions(STATUSES) }]} />}
        columns={[
          { header: "Plate", cell: (v) => <span className="font-mono font-bold text-slate-950">{v.licensePlate}</span> },
          { header: "Type", cell: (v) => v.type },
          { header: "Driver", cell: (v) => v.driver?.name ?? <span className="text-slate-600">Unassigned</span> },
          { header: "Status", cell: (v) => <StatusBadge status={v.status} /> },
          { header: "Actions", srOnly: true, className: "w-12 text-right", cell: menu },
        ]}
        card={(v) => (
          <div className="flex items-start justify-between gap-3 text-sm">
            <div className="space-y-1">
              <p className="flex items-center gap-2"><span className="font-mono text-base font-bold">{v.licensePlate}</span> <StatusBadge status={v.status} /></p>
              <p className="text-slate-700">{v.type} · {v.driver?.name ?? "Unassigned"}</p>
            </div>
            {menu(v)}
          </div>
        )}
      />
      <VehicleForm key={crud.form.key} open={crud.form.open} vehicle={crud.form.row} drivers={drivers} onClose={crud.closeForm} onSave={crud.save} />
      <ConfirmDialog open={Boolean(crud.deleting)} onClose={crud.cancelDelete} title={`Delete ${crud.deleting?.licensePlate}?`} confirmLabel="Delete vehicle" onConfirm={() => void crud.confirmDelete()}>
        This can&apos;t be undone. To keep the record, set the vehicle to Decommissioned instead.
      </ConfirmDialog>
    </>
  );
}
