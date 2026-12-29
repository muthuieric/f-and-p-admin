"use client";

import { useState } from "react";
import { Field, FormDialog, SelectField, TextField, fieldError } from "@/components/common/form";
import { toOptions } from "@/components/common/FilterBar";
import { AddressInput, useDebounced, type Address } from "@/components/map/AddressInput";
import { Textarea } from "@/components/ui/textarea";
import { useQuote } from "@/hooks/use-quote";
import { formatMoney } from "@/lib/format";
import { METHOD_LABELS } from "@/lib/payment-methods";
import { SHIPMENT_STATUSES } from "@/lib/status";
import type { DriverOption, PaymentMethod, Shipment } from "@/types";

const PACKAGE_TYPES = ["Parcel", "Box", "Document", "Fragile"];

const toForm = (s?: Shipment) => ({
  senderName: s?.senderName ?? s?.sender ?? "",
  senderPhone: s?.senderPhone ?? "",
  senderEmail: s?.senderEmail ?? "",
  pickup: { text: s?.pickupAddress ?? "", point: s?.pickupLat != null && s.pickupLng != null ? { lat: s.pickupLat, lng: s.pickupLng } : null } as Address,
  receiverName: s?.receiverName ?? "",
  receiverPhone: s?.receiverPhone ?? "",
  destination: { text: s?.destination ?? "", point: s?.destLat != null && s.destLng != null ? { lat: s.destLat, lng: s.destLng } : null } as Address,
  packageType: s?.packageType ?? "Parcel",
  weight: s?.weight ?? "",
  specialInstructions: s?.specialInstructions ?? "",
  driverId: s?.driverId ?? "unassigned",
  status: s?.status ?? "Pending",
  paymentMethod: (s?.paymentMethod ?? "Prepaid") as PaymentMethod,
  amountDue: s?.amountDue != null ? String(Number(s.amountDue)) : "",
});

/** Mount with a new `key` for each shipment, so the form starts from its values. */
export function ShipmentForm({ open, shipment, drivers, onClose, onSave }: { open: boolean; shipment?: Shipment; drivers: DriverOption[]; onClose: () => void; onSave: (body: Record<string, unknown>) => Promise<void> }) {
  const [form, setForm] = useState(() => toForm(shipment));
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  // Only new shipments are priced by themselves; changing one keeps its price
  const quote = useQuote(form.pickup.point, form.destination.point, useDebounced(form.weight, 500));
  const priceHint = quote?.amount == null ? "M-Pesa will ask for exactly this amount." : shipment ? `Your price list says ${formatMoney(quote.amount)}.` : `Leave empty to use your price list: ${formatMoney(quote.amount)}.`;

  const submit = () => {
    const { pickup, destination, driverId, amountDue, ...rest } = form;
    return onSave({
      ...rest,
      pickupAddress: pickup.text,
      pickupLat: pickup.point?.lat ?? null,
      pickupLng: pickup.point?.lng ?? null,
      destination: destination.text,
      destLat: destination.point?.lat ?? null,
      destLng: destination.point?.lng ?? null,
      driverId: driverId === "unassigned" ? null : driverId,
      amountDue: amountDue ? Number(amountDue) : null,
    });
  };

  // Keep the current driver selectable even if they are now inactive
  const driverOptions = drivers.map((d) => ({ value: d.id, label: d.status === "Active" ? d.name : `${d.name} (${d.status})` }));
  if (shipment?.driver && !drivers.some((d) => d.id === shipment.driverId)) driverOptions.push({ value: shipment.driver.id, label: `${shipment.driver.name} (Inactive)` });

  const group = "grid gap-4 border-t border-stone-200 pt-4 sm:grid-cols-2";
  const legend = "mb-1 text-sm font-semibold text-ink sm:col-span-2";
  return (
    <FormDialog
      wide
      open={open}
      onClose={onClose}
      onSubmit={submit}
      title={shipment ? `Edit ${shipment.trackingNumber}` : "New shipment"}
      description={shipment ? "Changes reach the rider and the customer straight away." : "A tracking number is created when you save."}
      submitLabel={shipment ? "Save changes" : "Create shipment"}
    >
      {(error) => (
        <div className="space-y-5">
          <div className={group}>
            <h3 className={legend}>Pickup</h3>
            <TextField label="Sender name" required maxLength={120} value={form.senderName} onChange={set("senderName")} error={fieldError(error, "senderName")} />
            <TextField label="Sender phone" type="tel" maxLength={30} value={form.senderPhone} onChange={set("senderPhone")} />
            <div className="sm:col-span-2">
              <AddressInput label="Pickup address" value={form.pickup} onChange={set("pickup")} />
            </div>
            <TextField label="Sender email" type="email" className="sm:col-span-2" hint="Gets the delivery confirmation." value={form.senderEmail} onChange={set("senderEmail")} error={fieldError(error, "senderEmail")} />
          </div>
          <div className={group}>
            <h3 className={legend}>Delivery</h3>
            <TextField label="Receiver name" required maxLength={120} value={form.receiverName} onChange={set("receiverName")} error={fieldError(error, "receiverName")} />
            <TextField label="Receiver phone" type="tel" maxLength={30} value={form.receiverPhone} onChange={set("receiverPhone")} />
            <div className="sm:col-span-2">
              <AddressInput label="Destination" required value={form.destination} onChange={set("destination")} error={fieldError(error, "destination")} />
            </div>
          </div>
          <div className={group}>
            <h3 className={legend}>Package and payment</h3>
            <SelectField label="Type" value={form.packageType} onChange={set("packageType")} options={toOptions(PACKAGE_TYPES.includes(form.packageType) ? PACKAGE_TYPES : [...PACKAGE_TYPES, form.packageType])} />
            <TextField label="Weight" placeholder="5 kg" maxLength={40} value={form.weight} onChange={set("weight")} />
            <SelectField label="Payment" value={form.paymentMethod} onChange={(v) => set("paymentMethod")(v as PaymentMethod)} options={(["Prepaid", "COD", ...(shipment?.paymentMethod === "Account" || shipment?.paymentMethod === "Deduct" ? [shipment.paymentMethod] : [])] as PaymentMethod[]).map((m) => ({ value: m, label: METHOD_LABELS[m] }))} />
            <TextField label="Price (KES)" type="number" inputMode="numeric" min={1} max={250000} step={1} hint={priceHint} value={form.amountDue} onChange={set("amountDue")} error={fieldError(error, "amountDue")} />
            <Field label="Instructions for the rider" className="sm:col-span-2">
              {(field) => <Textarea {...field} maxLength={1000} value={form.specialInstructions} onChange={(e) => set("specialInstructions")(e.target.value)} />}
            </Field>
          </div>
          <div className={group}>
            <h3 className={legend}>Dispatch</h3>
            <SelectField label="Driver" value={form.driverId} onChange={set("driverId")} options={[{ value: "unassigned", label: "Unassigned" }, ...driverOptions]} />
            <SelectField label="Status" value={form.status} onChange={(v) => set("status")(v as Shipment["status"])} options={toOptions(SHIPMENT_STATUSES)} />
          </div>
        </div>
      )}
    </FormDialog>
  );
}
