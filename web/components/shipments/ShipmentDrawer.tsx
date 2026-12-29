"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Camera, FileSignature, Pencil, Phone, Printer, Trash2, Undo2, X } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { AuditTrail } from "@/components/common/AuditTrail";
import { SelectField } from "@/components/common/form";
import { toOptions } from "@/components/common/FilterBar";
import { ErrorState, Skeleton, StatusBadge } from "@/components/common/states";
import { SuggestedDrivers } from "@/components/shipments/SuggestedDrivers";
import { Button } from "@/components/ui/button";
import { useApi } from "@/lib/api";
import { formatDateTime, formatMoney } from "@/lib/format";
import { METHOD_LABELS } from "@/lib/payment-methods";
import { formatWindow } from "@/lib/slots";
import { SHIPMENT_STATUSES } from "@/lib/status";
import type { DriverOption, Shipment } from "@/types";

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-1.5 text-sm">
    <dt className="text-stone-600">{label}</dt>
    <dd className="min-w-0 break-words font-medium text-ink">{children}</dd>
  </div>
);
const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-stone-200 px-5 py-4">
    <h3 className="mb-2 text-sm font-semibold text-ink">{title}</h3>
    {children}
  </section>
);
const PhoneLink = ({ phone }: { phone?: string | null }) =>
  phone ? (
    <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 text-brand-strong underline underline-offset-2">
      <Phone aria-hidden className="size-3.5" />
      {phone}
    </a>
  ) : (
    "Not given"
  );

interface Props {
  id: string | null;
  /** The table row, shown while the full record loads */
  preview?: Shipment;
  drivers: DriverOption[];
  onClose: () => void;
  onEdit: (s: Shipment) => void;
  onDelete: (s: Shipment) => void;
  onQuickUpdate: (s: Shipment, change: Partial<Shipment>) => void;
  onReturn: (s: Shipment) => void;
}

export function ShipmentDrawer({ id, preview, drivers, onClose, onEdit, onDelete, onQuickUpdate, onReturn }: Props) {
  const { data, error, mutate } = useApi<Shipment>(id ? `/shipments/${id}` : null);
  // The table row has any optimistic change; the full record has the extra fields
  const s = data && preview ? { ...data, status: preview.status, driverId: preview.driverId, pinIssue: preview.pinIssue, pinIssueKm: preview.pinIssueKm, deliveredOffKm: preview.deliveredOffKm } : data ?? preview;

  const print = async (shipment: Shipment) => {
    try {
      const { printShippingLabel } = await import("@/lib/print-label");
      await printShippingLabel(shipment);
    } catch {
      toast.error("The label couldn't be created. Please try again.");
    }
  };

  return (
    <DialogPrimitive.Root open={Boolean(id)} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-ink/40 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-40 flex w-full flex-col bg-white shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right sm:max-w-lg"
        >
          <header className="flex items-center justify-between gap-3 px-5 py-4">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <DialogPrimitive.Title className="font-mono text-xl font-bold">{s?.trackingNumber ?? "Shipment"}</DialogPrimitive.Title>
              {s && <StatusBadge status={s.status} />}
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon-lg" aria-label="Close">
                <X />
              </Button>
            </DialogPrimitive.Close>
          </header>

          <div className="flex-1 overflow-y-auto">
            {!s && error && <ErrorState error={error} onRetry={() => void mutate()} />}
            {!s && !error && (
              <div className="space-y-3 p-5">
                <Skeleton className="h-10" />
                <Skeleton className="h-32" />
                <Skeleton className="h-32" />
              </div>
            )}
            {s && (
              <>
                <div className="grid grid-cols-2 gap-3 border-t border-stone-200 bg-ground/60 px-5 py-4">
                  <SelectField label="Status" value={s.status} options={toOptions(SHIPMENT_STATUSES)} onChange={(v) => onQuickUpdate(s, { status: v as Shipment["status"] })} />
                  <SelectField
                    label="Driver"
                    value={s.driverId ?? "unassigned"}
                    options={[
                      { value: "unassigned", label: "Unassigned" },
                      ...drivers.map((d) => ({ value: d.id, label: d.name })),
                      ...(s.driver && !drivers.some((d) => d.id === s.driver?.id) ? [{ value: s.driver.id, label: s.driver.name }] : []),
                    ]}
                    onChange={(v) => onQuickUpdate(s, { driverId: v === "unassigned" ? null : v })}
                  />
                </div>
                {!s.driverId && s.status !== "Delivered" && s.status !== "Failed" && <SuggestedDrivers shipmentId={s.id} onChoose={(driverId) => onQuickUpdate(s, { driverId })} />}
                {s.status === "Failed" && (
                  <div className="border-t border-red-300 bg-red-50 px-5 py-3 text-sm font-medium text-red-950">
                    <p>Delivery failed: {s.failureReason ?? "no reason given"}</p>
                    {!s.returnOfId && s.failedFrom !== "Pending" && <Button variant="outline" size="sm" className="mt-2" onClick={() => onReturn(s)}><Undo2 /> Return to sender</Button>}
                  </div>
                )}
                {(s.pinIssueKm != null || s.deliveredOffKm != null) && (
                  <div className="space-y-2 border-t border-amber-300 bg-amber-50 px-5 py-3 text-sm text-amber-950">
                    {s.pinIssueKm != null && <p>The {s.pinIssue} pin is about {s.pinIssueKm} km from the typed address, so no price was set. Edit the shipment to move the pin or enter a price.</p>}
                    {s.deliveredOffKm != null && <p>The rider was {s.deliveredOffKm} km from the pin at delivery. The price may be too low, or the rider was not there. Check it with them.</p>}
                    <Button variant="outline" size="sm" onClick={() => onQuickUpdate(s, { pinChecked: true })}>I have checked it</Button>
                  </div>
                )}
                {s.deliveryCode && (
                  <div className="border-t border-stone-200 px-5 py-3 text-sm text-stone-700">
                    Delivery code <span className="ml-1 font-mono text-base font-bold tracking-widest text-ink">{s.deliveryCode}</span>
                    <p className="text-xs">Share it with the receiver only. The rider enters it on delivery.</p>
                  </div>
                )}
                <Section title="Pickup">
                  <dl>
                    <Row label="Sender">{s.senderName || s.sender}</Row>
                    <Row label="Phone"><PhoneLink phone={s.senderPhone} /></Row>
                    <Row label="Address">{s.pickupAddress || "Not given"}</Row>
                    {s.pickupFrom && <Row label="Agreed time">{formatWindow(s.pickupFrom, s.pickupTo)}</Row>}
                  </dl>
                </Section>
                <Section title="Delivery">
                  <dl>
                    <Row label="Receiver">{s.receiverName}</Row>
                    <Row label="Phone"><PhoneLink phone={s.receiverPhone} /></Row>
                    <Row label="Address">{s.destination}{s.pinnedByReceiver && <span className="block text-emerald-800">Pinned by the receiver</span>}{s.pinIssue === "unknown" && <span className="block font-normal text-stone-600">The map doesn&apos;t know one of the addresses, so the pins could not be compared with them</span>}</Row>
                    {s.deliverFrom && <Row label="Agreed time">{formatWindow(s.deliverFrom, s.deliverTo)}</Row>}
                    {(s.retries ?? 0) > 0 && <Row label="Extra attempts">{s.retries}</Row>}
                    {s.rating != null && <Row label="Rating">{s.rating} of 5{s.ratingComment && <span className="block font-normal text-stone-700">{s.ratingComment}</span>}</Row>}
                    {s.arrivedAt && <Row label="Rider arrived">{formatDateTime(s.arrivedAt)}</Row>}
                    {s.deliveredAt && <Row label="Delivered">{formatDateTime(s.deliveredAt)}</Row>}
                    {s.receivedBy && <Row label="Left with">{s.receivedBy}</Row>}
                    {s.podMethod && (
                      <Row label="Proof">
                        {s.signatureUrl ? (
                          <a href={s.signatureUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand-strong underline underline-offset-2">
                            <FileSignature aria-hidden className="size-3.5" /> View signature
                          </a>
                        ) : s.photoUrl ? (
                          <a href={s.photoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand-strong underline underline-offset-2">
                            <Camera aria-hidden className="size-3.5" /> View photo
                          </a>
                        ) : (
                          "Delivery code confirmed"
                        )}
                      </Row>
                    )}
                  </dl>
                </Section>
                <Section title="Package and payment">
                  <dl>
                    <Row label="Package">{[s.packageType, s.weight].filter(Boolean).join(", ") || "Not given"}</Row>
                    {s.specialInstructions && <Row label="Instructions">{s.specialInstructions}</Row>}
                    {s.reference && <Row label="Shop's order">{s.reference}</Row>}
                    {s.declaredValue != null && <Row label="Value">{formatMoney(s.declaredValue)}</Row>}
                    {s.goodsAmount != null && <Row label="Collect for shop"><span className="flex flex-wrap items-center gap-2">{formatMoney(s.goodsAmount)} <StatusBadge status={s.goodsStatus === "None" ? "Unpaid" : s.goodsStatus ?? "Unpaid"} /></span></Row>}
                    {s.riderPay != null && <Row label="Rider earned">{formatMoney(s.riderPay)}{s.riderKm != null && ` for ${s.riderKm} km`}</Row>}
                    <Row label="Price">{formatMoney(s.amountDue)}</Row>
                    <Row label="Payment">
                      <span className="flex flex-wrap items-center gap-2">
                        {METHOD_LABELS[s.paymentMethod ?? "Prepaid"]} <StatusBadge status={s.paymentStatus} />
                      </span>
                    </Row>
                    {s.mpesaReceipt && <Row label="M-Pesa receipt"><span className="font-mono">{s.mpesaReceipt}</span></Row>}
                  </dl>
                </Section>
                <Section title="Activity">
                  <AuditTrail key={`${s.status}-${s.updatedAt}`} entityId={s.id} />
                </Section>
              </>
            )}
          </div>

          {s && (
            <footer className="flex gap-2 border-t border-stone-300 px-5 py-3">
              <Button disabled={!data} onClick={() => data && onEdit(data)}>
                <Pencil /> Edit
              </Button>
              <Button variant="outline" onClick={() => void print(s)}>
                <Printer /> Print label
              </Button>
              <Button variant="ghost" className="ml-auto text-red-800 hover:bg-red-50 hover:text-red-900" onClick={() => onDelete(s)}>
                <Trash2 /> Delete
              </Button>
            </footer>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
