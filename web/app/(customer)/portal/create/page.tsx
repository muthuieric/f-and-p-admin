"use client";

import { useUser } from "@clerk/nextjs";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Field, SelectField, TextField, fieldError } from "@/components/common/form";
import { AddressInput, useDebounced, type Address } from "@/components/map/AddressInput";
import { SavedAddresses } from "@/components/shipments/SavedAddresses";
import { SlotField } from "@/components/shipments/SlotField";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useQuote } from "@/hooks/use-quote";
import { useApi, useApiClient } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { ApiError, errorMessage } from "@/lib/http";
import { paymentMethods } from "@/lib/payment-methods";
import type { SlotChoice } from "@/lib/slots";
import { cn } from "@/lib/utils";
import type { Account, PaymentMethod, Shipment } from "@/types";

interface CreateResponse {
  trackingNumber: string;
  shipmentId: string;
  checkoutRequestId?: string;
  paymentError?: string;
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="grid gap-4 rounded-2xl bg-white p-5 sm:grid-cols-2">
    <legend className="float-left mb-1 w-full text-lg font-bold sm:col-span-2">{title}</legend>
    {children}
  </fieldset>
);

export default function CreateShipmentPage() {
  const api = useApiClient();
  const { user } = useUser();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [senderName, setSenderName] = useState<string | null>(null);
  const [form, setForm] = useState({
    senderPhone: "", pickup: { text: "", point: null } as Address,
    receiverName: "", receiverPhone: "", destination: { text: "", point: null } as Address,
    packageType: "Parcel", weight: "", specialInstructions: "", paymentMethod: "Prepaid" as PaymentMethod, mpesaNumber: "",
    goodsAmount: "", declaredValue: "", reference: "", pickupSlot: null as SlotChoice | null, deliverSlot: null as SlotChoice | null,
  });
  const { data: account } = useApi<Account>("/portal/account", { revalidateOnFocus: false });
  const [saveReceiver, setSaveReceiver] = useState(false);
  const methods = paymentMethods(account, Number(form.goodsAmount) > 0);
  // Emptying the amount removes the choice that depends on it
  const method = methods.some((m) => m.value === form.paymentMethod) ? form.paymentMethod : "COD";

  // "Book again" copies an earlier shipment
  const again = useSearchParams().get("again");
  const { data: earlier } = useApi<Shipment>(again ? `/shipments/${encodeURIComponent(again)}` : null, { revalidateOnFocus: false, revalidateOnReconnect: false });
  const copied = useRef(false);
  useEffect(() => {
    if (!earlier || copied.current) return;
    copied.current = true;
    const place = (text?: string | null, lat?: number | null, lng?: number | null): Address => ({ text: text ?? "", point: lat != null && lng != null ? { lat, lng } : null });
    setSenderName(earlier.senderName ?? null);
    setForm((f) => ({
      ...f,
      senderPhone: earlier.senderPhone ?? "", pickup: place(earlier.pickupAddress, earlier.pickupLat, earlier.pickupLng),
      receiverName: earlier.receiverName, receiverPhone: earlier.receiverPhone ?? "", destination: place(earlier.destination, earlier.destLat, earlier.destLng),
      packageType: earlier.packageType ?? "Parcel", weight: earlier.weight ?? "", specialInstructions: earlier.specialInstructions ?? "",
    }));
  }, [earlier]);
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const quote = useQuote(form.pickup, form.destination, useDebounced(form.weight, 500), { checkPins: true });
  // One key per version of the form: resending the same booking can't create two
  const attempt = useRef({ body: "", key: "" });
  const sender = senderName ?? user?.fullName ?? ""; // Clerk loads after the first render

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { pickup, destination, goodsAmount, declaredValue, ...rest } = form;
    const body = {
      ...rest,
      paymentMethod: method,
      goodsAmount: goodsAmount ? Number(goodsAmount) : null,
      declaredValue: declaredValue ? Number(declaredValue) : null,
      quotedAmount: quote?.amount ?? null,
      senderName: sender,
      sender: user?.firstName ?? undefined,
      pickupAddress: pickup.text, pickupLat: pickup.point?.lat, pickupLng: pickup.point?.lng,
      destination: destination.text, destLat: destination.point?.lat, destLng: destination.point?.lng,
    };
    const json = JSON.stringify(body);
    if (attempt.current.body !== json) attempt.current = { body: json, key: crypto.randomUUID() };
    try {
      const res = await api.post<CreateResponse>("/portal/my-shipments", body, attempt.current.key);
      if (res.paymentError) toast.warning(`${res.trackingNumber} is booked, but not paid yet`, { description: res.paymentError });
      else toast.success(`${res.trackingNumber} is booked`);
      if (saveReceiver) {
        // The booking matters more, so a problem here is only mentioned
        await api.post("/portal/addresses", { name: form.receiverName, phone: form.receiverPhone, address: destination.text, lat: destination.point?.lat, lng: destination.point?.lng }).catch(() => toast.warning("The receiver wasn't saved for next time"));
      }
      router.push(method === "Prepaid" ? `/payment?shipment=${res.shipmentId}${res.checkoutRequestId ? "&waiting=1" : ""}` : "/portal");
    } catch (err) {
      setError(err);
      if (err instanceof ApiError && ["PRICE_CHANGED", "PIN_FAR"].includes(err.code)) void quote?.refresh();
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm font-medium text-brand-strong hover:underline"><ArrowLeft aria-hidden className="size-4" /> My shipments</Link>
      <h1 className="font-display mb-6 mt-3 text-5xl">Book a shipment</h1>
      <form onSubmit={submit} className="space-y-4">
        <Section title="Pickup">
          <TextField label="Sender name" required maxLength={120} value={sender} onChange={setSenderName} />
          <TextField label="Sender phone" type="tel" required maxLength={30} placeholder="0712 345 678" value={form.senderPhone} onChange={set("senderPhone")} />
          <div className="sm:col-span-2"><AddressInput label="Pickup address" required placeholder="Building, street, area" value={form.pickup} onChange={set("pickup")} /></div>
          <SlotField label="When can we collect it?" anyLabel="As soon as possible" className="sm:col-span-2" value={form.pickupSlot} onChange={set("pickupSlot")} />
        </Section>
        <Section title="Delivery">
          <SavedAddresses label="Someone you send to often" onPick={(a) => setForm((f) => ({ ...f, receiverName: a.name, receiverPhone: a.phone ?? "", destination: { text: a.address, point: a.lat != null && a.lng != null ? { lat: a.lat, lng: a.lng } : null } }))} />
          <TextField label="Receiver name" required maxLength={120} value={form.receiverName} onChange={set("receiverName")} error={fieldError(error, "receiverName")} />
          <TextField label="Receiver phone" type="tel" required maxLength={30} placeholder="0712 345 678" value={form.receiverPhone} onChange={set("receiverPhone")} />
          <div className="sm:col-span-2"><AddressInput label="Delivery address" required placeholder="Building, street, area" value={form.destination} onChange={set("destination")} /></div>
          <SlotField label="When should we deliver?" anyLabel="As soon as possible" className="sm:col-span-2" value={form.deliverSlot} onChange={set("deliverSlot")} />
          <label className="flex items-center gap-3 text-sm sm:col-span-2"><input type="checkbox" className="size-5 accent-ink" checked={saveReceiver} onChange={(e) => setSaveReceiver(e.target.checked)} /> Save this receiver for next time</label>
        </Section>
        <Section title="Package">
          <SelectField label="Type" value={form.packageType} onChange={set("packageType")} options={[{ value: "Parcel", label: "Parcel (small)" }, { value: "Box", label: "Box (medium or large)" }, { value: "Document", label: "Document" }, { value: "Fragile", label: "Fragile item" }]} />
          <TextField label="Approximate weight" placeholder="5 kg" maxLength={40} value={form.weight} onChange={set("weight")} />
          <TextField label="Value of the contents (KES)" type="number" inputMode="numeric" min={1} max={10_000_000} step={1} hint="The most you can claim if it is lost or damaged." value={form.declaredValue} onChange={set("declaredValue")} error={fieldError(error, "declaredValue")} />
          <TextField label="Your order number" maxLength={60} hint="Optional. Shown in your lists." value={form.reference} onChange={set("reference")} />
          {account?.options.goods && <TextField label="Collect from the receiver (KES)" type="number" inputMode="numeric" min={1} max={200_000} step={1} className="sm:col-span-2" hint="The price of your goods. The rider hands over the package only after the receiver has paid this by M-Pesa, and we send it to you." value={form.goodsAmount} onChange={set("goodsAmount")} error={fieldError(error, "goodsAmount")} />}
          <Field label="Instructions for the rider" className="sm:col-span-2">
            {(field) => <Textarea {...field} maxLength={1000} placeholder="Gate code, landmark, handle with care" value={form.specialInstructions} onChange={(e) => set("specialInstructions")(e.target.value)} />}
          </Field>
        </Section>
        <Section title="Payment">
          {methods.map((m) => (
            <label key={m.value} className={cn("flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring", method === m.value ? "border-ink bg-brand-soft ring-1 ring-ink" : "border-stone-300 hover:border-ink hover:bg-ground/40")}>
              <input type="radio" name="paymentMethod" value={m.value} checked={method === m.value} onChange={() => set("paymentMethod")(m.value)} className="mt-1 size-4 accent-ink" />
              <span><span className="block font-semibold">{m.title}</span><span className="text-sm text-stone-700">{m.note}</span></span>
            </label>
          ))}
          {method === "Prepaid" && (
            <TextField label="M-Pesa number" type="tel" required maxLength={20} className="sm:col-span-2" placeholder="0712 345 678" hint="Enter your PIN on this phone when the prompt appears." value={form.mpesaNumber} onChange={set("mpesaNumber")} />
          )}
        </Section>
        {quote?.amount != null && (
          <div aria-live="polite" className="flex items-baseline justify-between rounded-2xl bg-ink p-5 text-white">
            <span><span className="block font-semibold">Price</span><span className="text-sm text-stone-300">{quote.distanceKm} km by road</span></span>
            <span className="font-display text-5xl tabular-nums">{formatMoney(quote.amount)}</span>
          </div>
        )}
        {quote?.pin?.km != null && (
          <p role="alert" className="rounded-2xl bg-amber-100 p-4 text-sm text-amber-950">
            The {quote.pin.issue} pin is about {quote.pin.km} km from the address you typed. Move the pin to see your price. If the pin is right, you can still book, and our team will set the price.
          </p>
        )}
        {error != null && <p role="alert" className="rounded-lg bg-red-100 px-4 py-3 text-sm text-red-900">{errorMessage(error)}</p>}
        <Button type="submit" disabled={busy} size="lg" className="w-full">
          {busy && <Loader2 aria-hidden className="animate-spin" />}
          {busy ? "Booking…" : method === "Prepaid" ? "Book and pay" : "Book shipment"}
        </Button>
      </form>
    </div>
  );
}
