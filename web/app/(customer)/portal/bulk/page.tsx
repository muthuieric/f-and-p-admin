"use client";

import { ArrowLeft, Download, Loader2, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { SelectField, TextField } from "@/components/common/form";
import { AddressInput, type Address } from "@/components/map/AddressInput";
import { Button } from "@/components/ui/button";
import { useApi, useApiClient } from "@/lib/api";
import { BULK_COLUMNS, bulkTemplate, readBulk, rowError, toShillings, type BulkRow } from "@/lib/csv";
import { errorMessage } from "@/lib/http";
import { paymentMethods } from "@/lib/payment-methods";
import { cn } from "@/lib/utils";
import type { Account, PaymentMethod } from "@/types";

const BATCH = 25;
const MAX_ROWS = 500;
type Result = { trackingNumber: string } | { error: string };

export default function BulkPage() {
  const api = useApiClient();
  const { data: account } = useApi<Account>("/portal/account");
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [results, setResults] = useState<(Result | null)[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [pickup, setPickup] = useState<Address>({ text: "", point: null });
  const [phone, setPhone] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("COD");
  const [busy, setBusy] = useState(false);
  // A batch that is sent again after a lost answer keeps its key, so nothing is booked twice
  const keys = useRef(new Map<string, string>());
  const senderPhone = phone ?? account?.phone ?? "";

  const open = async (file: File) => {
    const { rows: read, missing } = readBulk(await file.text());
    setResults([]);
    const bad = /\.(xlsx?|ods|numbers)$/i.test(file.name) ? "Save the spreadsheet as CSV first: File, Save as, CSV." : missing.length ? `These columns are missing: ${missing.join(", ")}. Start from our template.` : !read.length ? "There are no rows in that file." : read.length > MAX_ROWS ? `Upload at most ${MAX_ROWS} rows at a time.` : null;
    setProblem(bad);
    setRows(bad ? [] : read);
  };
  const template = () => {
    const href = URL.createObjectURL(new Blob([bulkTemplate()], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href, download: "fp-courier-template.csv" }).click();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
  };

  const booked = results.filter((r) => r && "trackingNumber" in r).length;
  const failed = results.filter((r) => r && "error" in r).length;
  const todo = rows.map((_, i) => i).filter((i) => !(results[i] && "trackingNumber" in results[i]!));

  const submit = async () => {
    setBusy(true);
    setProblem(null);
    const next = [...results];
    try {
      for (let i = 0; i < todo.length; i += BATCH) {
        const batch = todo.slice(i, i + BATCH);
        const shipments = batch.map((n) => {
          const { goodsAmount, declaredValue, ...r } = rows[n];
          return { ...r, receiverName: r.receiverName ?? "", destination: r.destination ?? "", goodsAmount: toShillings(goodsAmount), declaredValue: toShillings(declaredValue), senderPhone, pickupAddress: pickup.text, pickupLat: pickup.point?.lat, pickupLng: pickup.point?.lng, paymentMethod: method };
        });
        const body = JSON.stringify(shipments);
        if (!keys.current.has(body)) keys.current.set(body, crypto.randomUUID());
        const answer = await api.post<{ results: Result[] }>("/portal/bulk", { shipments }, keys.current.get(body));
        keys.current.delete(body); // answered, so rows that failed may be tried again
        batch.forEach((n, k) => { next[n] = answer.results[k]; });
        setResults([...next]);
      }
    } catch (error) {
      setProblem(`${errorMessage(error)} Rows without a tracking number are not booked yet.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm font-medium text-brand-strong hover:underline"><ArrowLeft aria-hidden className="size-4" /> My shipments</Link>
      <h1 className="font-display mb-2 mt-3 text-5xl">Book many at once</h1>
      <p className="mb-6 max-w-2xl text-stone-700">Fill in our template in Excel or Google Sheets, save it as CSV, and upload it. Our team sets the price of each shipment, because addresses from a file aren&apos;t pinned on the map.</p>
      <div className="grid gap-4 rounded-2xl bg-white p-5 sm:grid-cols-2">
        <div className="sm:col-span-2"><AddressInput label="Pickup address for all of them" required value={pickup} onChange={setPickup} /></div>
        <TextField label="Your phone" type="tel" required maxLength={30} value={senderPhone} onChange={setPhone} />
        <SelectField label="Payment" value={method} onChange={(v) => setMethod(v as PaymentMethod)} options={paymentMethods(account).map((m) => ({ value: m.value, label: m.value === "Prepaid" ? "Pay each one later from My shipments" : m.title }))} />
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <Button type="button" variant="outline" className="h-11" onClick={template}><Download /> Get the template</Button>
          <Button asChild variant="outline" className="h-11 cursor-pointer focus-within:ring-2 focus-within:ring-ink">
            <label><Upload /> Choose CSV file<input type="file" accept=".csv,text/csv,.txt,.tsv,.xlsx,.xls" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void open(f); }} /></label>
          </Button>
        </div>
      </div>
      {problem && <p role="alert" className="mt-4 rounded-lg bg-red-100 px-4 py-3 text-sm text-red-900">{problem}</p>}
      {rows.length > 0 && (
        <div className="mt-4 rounded-2xl bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p aria-live="polite" className="font-semibold">{results.length ? `${booked} booked${failed ? `, ${failed} with a problem` : ""}` : `${rows.length} ${rows.length === 1 ? "shipment" : "shipments"} ready`}</p>
            <Button className="h-11" disabled={busy || !todo.length || !pickup.text.trim() || !senderPhone.trim()} onClick={() => void submit()}>
              {busy && <Loader2 aria-hidden className="animate-spin" />} {!todo.length ? "All booked" : failed ? `Try ${todo.length} again` : `Book ${todo.length}`}
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-y border-stone-200 text-left text-xs text-stone-700"><tr>{["Row", "Result", ...BULK_COLUMNS.slice(0, 3).map((c) => c.title), "Collect KES", "Order"].map((h) => <th key={h} scope="col" className="whitespace-nowrap px-4 py-2.5 font-semibold">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-stone-200">
                {rows.map((r, i) => {
                  const result = results[i];
                  return (
                    <tr key={i}>
                      <td className="px-4 py-3 tabular-nums">{i + 2}</td>
                      <td className={cn("px-4 py-3 font-medium", result && "error" in result ? "text-red-900" : "text-ink")}>{!result ? "Not booked yet" : "error" in result ? rowError(result.error) : <span className="font-mono">{result.trackingNumber}</span>}</td>
                      <td className="px-4 py-3">{r.receiverName}</td><td className="px-4 py-3">{r.receiverPhone}</td><td className="px-4 py-3">{r.destination}</td><td className="px-4 py-3">{r.goodsAmount}</td><td className="px-4 py-3">{r.reference}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
