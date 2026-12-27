"use client";

import { CheckCircle2, Loader2, SearchX } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { TextField } from "@/components/common/form";
import { EmptyState, ErrorState, Skeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useApi, useApiClient } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { errorMessage } from "@/lib/http";
import { useRealtime } from "@/lib/realtime";

interface PaymentState {
  trackingNumber: string;
  amountDue: string | null;
  paymentStatus: "Pending" | "Paid" | "Failed";
  mpesaReceipt: string | null;
  failureReason: string | null;
}

const WAIT_MS = 90_000; // M-Pesa prompts expire after about a minute

function Payment({ id, startWaiting }: { id: string; startWaiting: boolean }) {
  const api = useApiClient();
  const [waiting, setWaiting] = useState(startWaiting);
  const [timedOut, setTimedOut] = useState(false);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  // The live event is usually first; polling covers a dropped connection
  const { data, error: loadError, mutate } = useApi<PaymentState>(`/portal/status/${id}`, { refreshInterval: waiting ? 4000 : 0 });
  useRealtime({ payment_update: () => void mutate() }, { enabled: waiting });

  const settled = data?.paymentStatus === "Paid" || data?.paymentStatus === "Failed";
  useEffect(() => {
    if (!waiting) return;
    if (settled) return setWaiting(false);
    const timer = setTimeout(() => {
      setWaiting(false);
      setTimedOut(true);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting, settled]);

  const pay = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setTimedOut(false);
    try {
      await api.post("/mpesa/stkpush", { shipmentId: id, phoneNumber: phone });
      await mutate((s) => s && { ...s, paymentStatus: "Pending", failureReason: null }, { revalidate: false });
      setWaiting(true);
    } catch (err) {
      setError(err);
      void mutate();
    } finally {
      setBusy(false);
    }
  };

  if (!data && loadError) return <ErrorState error={loadError} onRetry={() => void mutate()} />;
  if (!data) return <div className="p-6"><Skeleton className="h-40" /></div>;

  if (data.paymentStatus === "Paid") {
    return (
      <div role="status" className="p-8 text-center">
        <CheckCircle2 aria-hidden className="mx-auto size-12 text-emerald-700" />
        <h1 className="mt-3 text-xl font-bold">Payment received</h1>
        <p className="mt-1 text-slate-700">{data.trackingNumber} is paid. {data.mpesaReceipt && <>Receipt <span className="font-mono font-semibold">{data.mpesaReceipt}</span>.</>}</p>
        <Button asChild className="mt-6"><Link href="/portal">Back to my shipments</Link></Button>
      </div>
    );
  }
  if (waiting) {
    return (
      <div role="status" className="p-8 text-center">
        <Loader2 aria-hidden className="mx-auto size-10 animate-spin text-blue-700" />
        <h1 className="mt-4 text-xl font-bold">Check your phone</h1>
        <p className="mt-1 text-slate-700">Enter your M-Pesa PIN to pay for {data.trackingNumber}. This page updates by itself.</p>
      </div>
    );
  }
  const notice = error ? errorMessage(error) : data.paymentStatus === "Failed" ? `The last payment didn't go through${data.failureReason ? `: ${data.failureReason}` : ""}.` : timedOut ? "We haven't heard back from M-Pesa. If you entered your PIN, wait for the SMS before paying again." : null;
  return (
    <form onSubmit={pay} className="space-y-5 p-6">
      <div>
        <h1 className="text-xl font-bold">Pay with M-Pesa</h1>
        <p className="mt-1 text-slate-700">{data.trackingNumber}{data.amountDue != null && <>, <strong className="text-slate-950">{formatMoney(data.amountDue)}</strong></>}</p>
      </div>
      {notice && <p role="alert" className="rounded-md border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-950">{notice}</p>}
      <TextField label="M-Pesa number" type="tel" required maxLength={20} placeholder="0712 345 678" value={phone} onChange={setPhone} />
      <Button type="submit" disabled={busy} className="h-12 w-full text-base">{busy && <Loader2 aria-hidden className="animate-spin" />}Send payment prompt</Button>
      <Button asChild variant="ghost" className="w-full"><Link href="/portal">Pay later</Link></Button>
    </form>
  );
}

function PaymentPageContent() {
  const params = useSearchParams();
  const id = params.get("shipment");
  if (!id) return <EmptyState icon={SearchX} title="No shipment selected" action={<Button asChild><Link href="/portal">My shipments</Link></Button>}>Choose Pay now on one of your shipments.</EmptyState>;
  return <Payment id={id} startWaiting={params.get("waiting") === "1"} />;
}

export default function PaymentPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12">
      <div className="overflow-hidden rounded-lg border border-slate-300 bg-white"><Suspense><PaymentPageContent /></Suspense></div>
    </div>
  );
}
