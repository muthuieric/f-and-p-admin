"use client";

import { useUser } from "@clerk/nextjs";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Field, SelectField, TextField, fieldError } from "@/components/common/form";
import { AddressInput, useDebounced, type Address } from "@/components/map/AddressInput";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useQuote } from "@/hooks/use-quote";
import { useApiClient } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { ApiError, errorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";

interface CreateResponse {
  trackingNumber: string;
  shipmentId: string;
  checkoutRequestId?: string;
  paymentError?: string;
}

const METHODS = [
  { value: "Prepaid", title: "Pay now with M-Pesa", note: "You'll get a prompt on your phone" },
  { value: "COD", title: "Pay on delivery", note: "Pay when the package arrives" },
] as const;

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
    packageType: "Parcel", weight: "", specialInstructions: "", paymentMethod: "Prepaid" as "Prepaid" | "COD", mpesaNumber: "",
  });
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const quote = useQuote(form.pickup.point, form.destination.point, useDebounced(form.weight, 500));
  // One key per version of the form: resending the same booking can't create two
  const attempt = useRef({ body: "", key: "" });
  const sender = senderName ?? user?.fullName ?? ""; // Clerk loads after the first render

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { pickup, destination, ...rest } = form;
    const body = {
      ...rest,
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
      router.push(form.paymentMethod === "Prepaid" ? `/payment?shipment=${res.shipmentId}${res.checkoutRequestId ? "&waiting=1" : ""}` : "/portal");
    } catch (err) {
      setError(err);
      if (err instanceof ApiError && err.code === "PRICE_CHANGED") void quote?.refresh();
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
        </Section>
        <Section title="Delivery">
          <TextField label="Receiver name" required maxLength={120} value={form.receiverName} onChange={set("receiverName")} error={fieldError(error, "receiverName")} />
          <TextField label="Receiver phone" type="tel" required maxLength={30} placeholder="0712 345 678" value={form.receiverPhone} onChange={set("receiverPhone")} />
          <div className="sm:col-span-2"><AddressInput label="Delivery address" required placeholder="Building, street, area" value={form.destination} onChange={set("destination")} /></div>
        </Section>
        <Section title="Package">
          <SelectField label="Type" value={form.packageType} onChange={set("packageType")} options={[{ value: "Parcel", label: "Parcel (small)" }, { value: "Box", label: "Box (medium or large)" }, { value: "Document", label: "Document" }, { value: "Fragile", label: "Fragile item" }]} />
          <TextField label="Approximate weight" placeholder="5 kg" maxLength={40} value={form.weight} onChange={set("weight")} />
          <Field label="Instructions for the rider" className="sm:col-span-2">
            {(field) => <Textarea {...field} maxLength={1000} placeholder="Gate code, landmark, handle with care" value={form.specialInstructions} onChange={(e) => set("specialInstructions")(e.target.value)} />}
          </Field>
        </Section>
        <Section title="Payment">
          {METHODS.map((m) => (
            <label key={m.value} className={cn("flex cursor-pointer gap-3 rounded-xl border p-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring", form.paymentMethod === m.value ? "border-ink bg-brand-soft ring-1 ring-ink" : "border-stone-300")}>
              <input type="radio" name="paymentMethod" value={m.value} checked={form.paymentMethod === m.value} onChange={() => set("paymentMethod")(m.value)} className="mt-1 size-4 accent-ink" />
              <span><span className="block font-semibold">{m.title}</span><span className="text-sm text-stone-700">{m.note}</span></span>
            </label>
          ))}
          {form.paymentMethod === "Prepaid" && (
            <TextField label="M-Pesa number" type="tel" required maxLength={20} className="sm:col-span-2" placeholder="0712 345 678" hint="Enter your PIN on this phone when the prompt appears." value={form.mpesaNumber} onChange={set("mpesaNumber")} />
          )}
        </Section>
        {quote?.amount != null && (
          <div aria-live="polite" className="flex items-baseline justify-between rounded-2xl bg-ink p-5 text-white">
            <span><span className="block font-semibold">Price</span><span className="text-sm text-stone-300">{quote.distanceKm} km by road</span></span>
            <span className="font-display text-5xl tabular-nums">{formatMoney(quote.amount)}</span>
          </div>
        )}
        {error != null && <p role="alert" className="rounded-lg bg-red-100 px-4 py-3 text-sm text-red-900">{errorMessage(error)}</p>}
        <Button type="submit" disabled={busy} size="lg" className="w-full">
          {busy && <Loader2 aria-hidden className="animate-spin" />}
          {busy ? "Booking…" : form.paymentMethod === "Prepaid" ? "Book and pay" : "Book shipment"}
        </Button>
      </form>
    </div>
  );
}
