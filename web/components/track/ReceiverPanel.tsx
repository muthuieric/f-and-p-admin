"use client";

import { MapPinCheck, Star } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { SlotField } from "@/components/shipments/SlotField";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { errorMessage, request } from "@/lib/http";
import type { SlotChoice } from "@/lib/slots";
import { cn } from "@/lib/utils";
import type { LatLng } from "@/types";

const PinPicker = dynamic(() => import("@/components/map/PinPicker").then((m) => m.PinPicker), { ssr: false });

interface Receiver {
  canPin: boolean;
  pin: LatLng | null;
  pinnedByReceiver: boolean;
  canRetry: boolean;
  canRate: boolean;
  rating: number | null;
  toPay: number | null;
}

const card = "mb-4 rounded-3xl bg-white p-6 sm:p-8";

/** What the person receiving the package can do. Needs the key from the link they were texted. */
export function ReceiverPanel({ number, receiverKey, onChange }: { number: string; receiverKey: string; onChange: () => void }) {
  const path = `/track/${encodeURIComponent(number)}`;
  const { data, mutate } = useApi<Receiver>(`${path}/receiver?key=${encodeURIComponent(receiverKey)}`);
  const [picking, setPicking] = useState(false);
  const [when, setWhen] = useState<SlotChoice | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thanks, setThanks] = useState<string | null>(null);

  const send = async (what: "pin" | "retry" | "rating", body: object, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await mutate(await request<Receiver>(`${path}/${what}`, { method: "POST", body: { key: receiverKey, ...body } }), { revalidate: false });
      setThanks(message);
      setPicking(false);
      onChange();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!data) return null;
  const alert = error && <p role="alert" className="mt-3 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-900">{error}</p>;
  return (
    <>
      {thanks && <p role="status" className="mb-4 rounded-2xl bg-emerald-100 px-5 py-4 font-semibold text-emerald-950">{thanks}</p>}
      {data.canPin && (
        <section className={cn(card, "flex flex-wrap items-center justify-between gap-4")}>
          <div className="max-w-xl">
            <h2 className="text-lg font-bold">{data.pinnedByReceiver ? "Your rider knows exactly where to go" : "Help the rider find you"}</h2>
            <p className="mt-1 text-stone-700">{data.pinnedByReceiver ? "You can still move the pin if you'll be somewhere else nearby." : "Maps often miss the right gate. Pin where you are, and the rider is taken straight there."}</p>
            {data.toPay != null && <p className="mt-2 font-semibold">Have {formatMoney(data.toPay)} ready on M-Pesa for your order. The rider sends you a prompt before handing over the package.</p>}
          </div>
          <Button size="lg" variant={data.pinnedByReceiver ? "outline" : "default"} onClick={() => { setError(null); setPicking(true); }}><MapPinCheck /> {data.pinnedByReceiver ? "Move my pin" : "Pin my location"}</Button>
        </section>
      )}
      {data.canRetry && (
        <section className={card}>
          <h2 className="text-lg font-bold">Choose a new delivery time</h2>
          <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (when) void send("retry", { when }, "Booked. We'll bring it at the time you chose."); }}>
            <SlotField label="When suits you?" className="w-full sm:w-72" value={when} onChange={setWhen} />
            <Button type="submit" className="h-10" disabled={!when || busy}>Deliver then</Button>
          </form>
          {alert}
        </section>
      )}
      {data.canRate && (
        <section className={card}>
          <h2 className="text-lg font-bold">How was your delivery?</h2>
          <form onSubmit={(e) => { e.preventDefault(); void send("rating", { stars, comment }, "Thank you for telling us."); }}>
            <div role="radiogroup" aria-label="Stars" className="mt-3 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} onClick={() => setStars(n)} className="rounded-lg p-1.5 transition-transform hover:scale-110 active:scale-95">
                  <Star aria-hidden className={cn("size-9", n <= stars ? "fill-brand text-ink" : "text-stone-400")} />
                </button>
              ))}
            </div>
            {stars > 0 && (
              <div className="mt-3 max-w-lg space-y-3">
                <Textarea aria-label="Anything to add? (optional)" placeholder="Anything to add? (optional)" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
                <Button type="submit" disabled={busy}>Send</Button>
              </div>
            )}
          </form>
          {alert}
        </section>
      )}
      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="p-4">
            <DialogTitle>Where should we bring it?</DialogTitle>
            <DialogDescription>If you are there now, use your location. Then drag the pin to the right gate or door.</DialogDescription>
          </DialogHeader>
          <PinPicker initial={data.pin} busy={busy} onConfirm={(p) => void send("pin", { lat: p.lat, lng: p.lng }, "Thank you. The rider can see your exact location.")} />
          {error && <p role="alert" className="px-4 pb-4 text-sm font-medium text-red-900">{error}</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}
