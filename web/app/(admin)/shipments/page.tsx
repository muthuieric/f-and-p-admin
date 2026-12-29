"use client";

import { AlertTriangle, Package, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { RouteLine } from "@/components/brand/RouteLine";
import { ConfirmDialog } from "@/components/common/form";
import { DataTable, type Column } from "@/components/common/DataTable";
import { FilterBar, focusSearch, toOptions } from "@/components/common/FilterBar";
import { Kbd, PageHeader, StatusBadge } from "@/components/common/states";
import { AssignBar } from "@/components/shipments/AssignBar";
import { ShipmentDrawer } from "@/components/shipments/ShipmentDrawer";
import { ShipmentForm } from "@/components/shipments/ShipmentForm";
import { Button } from "@/components/ui/button";
import { useList, useUrlParams } from "@/hooks/use-list";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { useApi, useApiClient } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { errorMessage } from "@/lib/http";
import { patchRow, removeRow } from "@/lib/optimistic";
import { useRealtime } from "@/lib/realtime";
import { SHIPMENT_STATUSES } from "@/lib/status";
import type { DriverOption, Shipment } from "@/types";

const Failure = ({ s }: { s: Shipment }) =>
  s.status === "Failed" && s.failureReason ? (
    <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-900">
      <AlertTriangle aria-hidden className="mt-0.5 size-3 shrink-0" /> {s.failureReason}
    </p>
  ) : null;

const PinWarning = ({ s }: { s: Shipment }) =>
  s.pinIssueKm != null || s.deliveredOffKm != null ? (
    <p className="mt-1 flex items-start gap-1 text-xs font-medium text-amber-900">
      <AlertTriangle aria-hidden className="mt-0.5 size-3 shrink-0" /> Check the map pin
    </p>
  ) : null;

const columns: Column<Shipment>[] = [
  {
    header: "Tracking",
    cell: (s) => (
      <>
        <p className="font-mono font-bold text-ink">{s.trackingNumber}</p>
        <p className="text-xs text-stone-600">{formatDateTime(s.createdAt)}</p>
      </>
    ),
  },
  { header: "Status", cell: (s) => <><StatusBadge status={s.status} /><Failure s={s} /><PinWarning s={s} /></> },
  {
    header: "Route",
    className: "w-2/5 max-w-0",
    cell: (s) => (
      <RouteLine
        from={<p className="truncate"><span className="font-semibold">{s.senderName || s.sender}</span> <span className="text-stone-600">{s.pickupAddress}</span></p>}
        to={<p className="truncate"><span className="font-semibold">{s.receiverName}</span> <span className="text-stone-600">{s.destination}</span></p>}
      />
    ),
  },
  { header: "Driver", cell: (s) => s.driver?.name ?? <span className="font-medium text-amber-900">Unassigned</span> },
  { header: "Payment", cell: (s) => <StatusBadge status={s.paymentStatus} /> },
];

export default function ShipmentsPage() {
  const api = useApiClient();
  const url = useUrlParams();
  const list = useList<Shipment>("/shipments", ["q", "status", "driverId", "range", "pin"]);
  const { data: drivers = [] } = useApi<DriverOption[]>("/drivers/options");
  const [form, setForm] = useState<{ open: boolean; shipment?: Shipment; key: number }>({ open: false, key: 0 });
  const [deleting, setDeleting] = useState<Shipment | null>(null);

  const [ticked, setTicked] = useState<string[]>([]);
  // Only rows on screen count, so nothing is assigned out of sight
  const selected = ticked.filter((id) => list.rows?.some((s) => s.id === id));

  const openId = url.get("open") || null;
  const setOpen = (id: string | null) => url.set({ open: id });
  const openForm = (shipment?: Shipment) => setForm((f) => ({ open: true, shipment, key: f.key + 1 }));

  useShortcuts({ n: () => openForm(), "/": focusSearch });
  useRealtime({ shipment_update: () => void list.mutate(), payment_update: () => void list.mutate() });

  const save = async (body: Record<string, unknown>) => {
    if (form.shipment) await api.put(`/shipments/${form.shipment.id}`, body);
    else {
      const created = await api.post<Shipment>("/shipments", body);
      toast.success(`${created.trackingNumber} created`);
    }
    void list.mutate();
  };

  // The table changes at once; if the server refuses, SWR puts the old rows back
  const quickUpdate = async (s: Shipment, change: Partial<Shipment>) => {
    const driver = change.driverId !== undefined ? { driver: drivers.find((d) => d.id === change.driverId) ?? null } : {};
    try {
      await list.mutate(
        async (page) => patchRow(page, await api.put<Shipment>(`/shipments/${s.id}`, change), driver),
        { optimisticData: (page) => patchRow(page, { ...change, id: s.id }, driver)!, rollbackOnError: true },
      );
    } catch (error) {
      toast.error(`${s.trackingNumber} was not updated`, { description: errorMessage(error) });
    }
  };

  const sendBack = async (s: Shipment) => {
    try {
      const back = await api.post<Shipment>(`/shipments/${s.id}/return`, {});
      toast.success(`${back.trackingNumber} takes it back to the sender`);
      setOpen(back.id);
      void list.mutate();
    } catch (error) {
      toast.error("No return was booked", { description: errorMessage(error) });
    }
  };

  const remove = async (s: Shipment) => {
    setDeleting(null);
    setOpen(null);
    try {
      await list.mutate(
        async (page) => {
          await api.delete(`/shipments/${s.id}`);
          return removeRow(page, s.id);
        },
        { optimisticData: (page) => removeRow(page, s.id)!, rollbackOnError: true },
      );
      toast.success(`${s.trackingNumber} deleted`);
    } catch (error) {
      toast.error(`${s.trackingNumber} was not deleted`, { description: errorMessage(error) });
    }
  };

  const newButton = (
    <Button onClick={() => openForm()}>
      <Plus /> New shipment
    </Button>
  );

  return (
    <>
      <PageHeader title="Shipments" description={<span className="hidden lg:inline">Press <Kbd>n</Kbd> for a new shipment, <Kbd>/</Kbd> to search, <Kbd>?</Kbd> for all shortcuts.</span>}>
        {newButton}
      </PageHeader>
      <DataTable
        list={list}
        caption="Shipments"
        columns={columns}
        onOpen={(s) => setOpen(s.id)}
        selection={{ ids: selected, onChange: setTicked, label: (s) => s.trackingNumber, canSelect: (s) => s.status !== "Delivered" && s.status !== "Failed" }}
        empty={{ icon: Package, title: "No shipments yet", hint: "Create one here, or wait for a customer to book from the portal.", action: newButton }}
        filters={
          <FilterBar
            list={list}
            searchLabel="Search tracking number, name, phone or address"
            filters={[
              { name: "status", label: "Status", options: [{ value: "Open", label: "Not finished" }, ...toOptions(SHIPMENT_STATUSES)] },
              { name: "driverId", label: "Driver", options: [{ value: "unassigned", label: "Unassigned" }, ...drivers.map((d) => ({ value: d.id, label: d.name }))] },
              { name: "range", label: "Created", options: [{ value: "today", label: "Today" }, { value: "week", label: "Last 7 days" }, { value: "month", label: "Last month" }] },
              { name: "pin", label: "Map pins", options: [{ value: "check", label: "To check" }] },
            ]}
          />
        }
        card={(s) => (
          <button type="button" onClick={() => setOpen(s.id)} className="-m-2 block w-[calc(100%+1rem)] rounded-lg p-2 text-left transition-colors hover:bg-ground/60 active:bg-ground">
            <span className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold">{s.trackingNumber}</span>
              <StatusBadge status={s.status} />
            </span>
            <span className="mt-2 block text-sm font-semibold">{s.receiverName}</span>
            <span className="block text-sm text-stone-700">{s.destination}</span>
            <span className="mt-2 flex items-center justify-between text-sm text-stone-700">
              {s.driver?.name ?? "Unassigned"}
              <StatusBadge status={s.paymentStatus} prefix="Payment" />
            </span>
          </button>
        )}
      />
      <AssignBar ids={selected} drivers={drivers} onClear={() => setTicked([])} onDone={() => { setTicked([]); void list.mutate(); }} />
      <ShipmentDrawer
        id={openId}
        preview={list.rows?.find((s) => s.id === openId)}
        drivers={drivers}
        onClose={() => setOpen(null)}
        onEdit={openForm}
        onDelete={setDeleting}
        onQuickUpdate={quickUpdate}
        onReturn={(s) => void sendBack(s)}
      />
      <ShipmentForm key={form.key} open={form.open} shipment={form.shipment} drivers={drivers} onClose={() => setForm((f) => ({ ...f, open: false }))} onSave={save} />
      <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} title={`Delete ${deleting?.trackingNumber}?`} confirmLabel="Delete shipment" onConfirm={() => deleting && void remove(deleting)}>
        This removes the shipment for the rider and the customer, and can&apos;t be undone. Payment records are kept.
      </ConfirmDialog>
    </>
  );
}
