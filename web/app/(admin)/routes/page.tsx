"use client";

import { MapPinned, Plus } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog, RowMenu, useCrud } from "@/components/common/CrudPage";
import { DataTable } from "@/components/common/DataTable";
import { FormDialog, TextField, fieldError } from "@/components/common/form";
import { PageHeader } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useList } from "@/hooks/use-list";
import type { DeliveryRoute } from "@/types";

function ZoneForm({ open, zone, onClose, onSave }: { open: boolean; zone?: DeliveryRoute; onClose: () => void; onSave: (body: unknown) => Promise<void> }) {
  const [form, setForm] = useState({ name: zone?.name ?? "", description: zone?.description ?? "" });
  return (
    <FormDialog open={open} onClose={onClose} onSubmit={() => onSave(form)} title={zone ? `Edit ${zone.name}` : "Add zone"} description="A named corridor your riders cover." submitLabel={zone ? "Save changes" : "Add zone"}>
      {(error) => (
        <div className="space-y-4">
          <TextField label="Name" required maxLength={120} placeholder="Jogoo Road" value={form.name} onChange={(name) => setForm((f) => ({ ...f, name }))} error={fieldError(error, "name")} />
          <TextField label="Coverage" required maxLength={400} placeholder="All through to Ruai" value={form.description} onChange={(description) => setForm((f) => ({ ...f, description }))} error={fieldError(error, "description")} />
        </div>
      )}
    </FormDialog>
  );
}

export default function ZonesPage() {
  const list = useList<DeliveryRoute>("/routes", []);
  const crud = useCrud("/routes", list, (z) => z.name);
  const menu = (z: DeliveryRoute) => <RowMenu name={z.name} onEdit={() => crud.openForm(z)} onDelete={() => crud.askDelete(z)} />;
  const add = (
    <Button onClick={() => crud.openForm()}>
      <Plus /> Add zone
    </Button>
  );
  return (
    <>
      <PageHeader title="Delivery zones">{add}</PageHeader>
      <DataTable
        list={list}
        caption="Delivery zones"
        onOpen={crud.openForm}
        empty={{ icon: MapPinned, title: "No zones yet", hint: "Add the corridors your riders cover.", action: add }}
        columns={[
          { header: "Zone", cell: (z) => <span className="font-semibold text-slate-950">{z.name}</span> },
          { header: "Coverage", cell: (z) => z.description },
          { header: "Actions", srOnly: true, className: "w-12 text-right", cell: menu },
        ]}
        card={(z) => (
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{z.name}</p>
              <p className="text-sm text-slate-700">{z.description}</p>
            </div>
            {menu(z)}
          </div>
        )}
      />
      <ZoneForm key={crud.form.key} open={crud.form.open} zone={crud.form.row} onClose={crud.closeForm} onSave={crud.save} />
      <ConfirmDialog open={Boolean(crud.deleting)} onClose={crud.cancelDelete} title={`Delete ${crud.deleting?.name}?`} confirmLabel="Delete zone" onConfirm={() => void crud.confirmDelete()}>
        This can&apos;t be undone.
      </ConfirmDialog>
    </>
  );
}
