"use client";

import { ArrowLeft, Copy, Download, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ConfirmDialog, TextField } from "@/components/common/form";
import { ErrorState, Skeleton, StatusBadge } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useApi, useApiClient } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { formatAgo, formatDate, formatMoney } from "@/lib/format";
import { errorMessage } from "@/lib/http";
import type { Account, ApiKey, Claim, Invoice, InvoiceDetail, Payout, SavedAddress } from "@/types";

const Panel = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => (
  <section className="rounded-2xl bg-white p-5">
    <h2 className="text-lg font-bold">{title}</h2>
    {note && <p className="mt-1 max-w-2xl text-sm text-stone-700">{note}</p>}
    <div className="mt-4">{children}</div>
  </section>
);
const Row = ({ children }: { children: ReactNode }) => <li className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">{children}</li>;
const List = ({ children }: { children: ReactNode }) => <ul className="divide-y divide-stone-200">{children}</ul>;
const failed = (what: string) => (error: unknown) => void toast.error(what, { description: errorMessage(error) });

function Details({ account, onSaved }: { account: Account; onSaved: () => void }) {
  const api = useApiClient();
  const [shopName, setShopName] = useState(account.shopName);
  const [phone, setPhone] = useState(account.phone ?? "");
  const save = (e: FormEvent) => {
    e.preventDefault();
    void api.put("/portal/account", { shopName, phone }).then(() => { toast.success("Saved"); onSaved(); }).catch(failed("Not saved"));
  };
  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      <TextField label="Business name" required maxLength={120} value={shopName} onChange={setShopName} />
      <TextField label="Phone" type="tel" maxLength={30} hint={account.options.goods ? "Money we collect for you is sent to this number." : undefined} value={phone} onChange={setPhone} />
      <div><Button type="submit">Save</Button></div>
    </form>
  );
}

function Money() {
  const { data } = useApi<{ waiting: { amount: number; count: number }; payouts: Payout[] }>("/portal/payouts");
  if (!data) return <Skeleton className="h-20" />;
  return (
    <>
      <p className="font-display text-5xl tabular-nums">{formatMoney(data.waiting.amount)}</p>
      <p className="text-sm text-stone-700">collected from {data.waiting.count} {data.waiting.count === 1 ? "customer" : "customers"} and not sent to you yet, before our prices are taken off</p>
      {data.payouts.length > 0 && <List>{data.payouts.map((p) => <Row key={p.id}><span><span className="font-semibold">{formatMoney(p.amount)}</span> for {p.count} {p.count === 1 ? "shipment" : "shipments"}</span><span className="text-stone-700">{formatDate(p.createdAt)}, reference <span className="font-mono">{p.reference}</span></span></Row>)}</List>}
    </>
  );
}

function Invoices() {
  const api = useApiClient();
  const { data } = useApi<Invoice[]>("/portal/invoices");
  const download = (id: string) => Promise.all([api.get<InvoiceDetail>(`/portal/invoices/${id}`), import("@/lib/pdf")]).then(([i, pdf]) => pdf.saveInvoice(i)).catch(failed("The statement wasn't downloaded"));
  if (!data) return <Skeleton className="h-20" />;
  if (!data.length) return <p className="text-sm text-stone-600">Your first statement appears after the end of the month.</p>;
  return <List>{data.map((i) => (
    <Row key={i.id}>
      <span><span className="font-semibold">{i.number}</span><span className="block text-stone-700">{i.count} shipments, {formatMoney(i.total)}</span></span>
      <span className="flex items-center gap-3"><StatusBadge status={i.status} /><Button variant="outline" size="sm" onClick={() => void download(i.id)}><Download /> PDF</Button></span>
    </Row>
  ))}</List>;
}

function Addresses() {
  const api = useApiClient();
  const { data, mutate } = useApi<SavedAddress[]>("/portal/addresses");
  if (!data) return <Skeleton className="h-20" />;
  if (!data.length) return <p className="text-sm text-stone-600">Tick “Save this receiver” when you book, and they appear here.</p>;
  const remove = (a: SavedAddress) => api.delete(`/portal/addresses/${a.id}`).then(() => mutate()).catch(failed("Not deleted"));
  return <List>{data.map((a) => <Row key={a.id}><span className="min-w-0 flex-1"><span className="font-semibold">{a.name}</span><span className="block text-stone-700">{[a.phone, a.address].filter(Boolean).join(", ")}</span></span><Button variant="ghost" size="icon" aria-label={`Delete ${a.name}`} onClick={() => void remove(a)}><Trash2 /></Button></Row>)}</List>;
}

function Claims() {
  const { data } = useApi<Claim[]>("/portal/claims");
  if (!data) return <Skeleton className="h-20" />;
  if (!data.length) return <p className="text-sm text-stone-600">None. If something is lost or damaged, use Report a problem on that shipment.</p>;
  return <List>{data.map((c) => (
    <Row key={c.id}>
      <span className="min-w-0 flex-1"><span className="font-semibold">{c.type}: <span className="font-mono">{c.shipment.trackingNumber}</span></span><span className="block text-stone-700">You asked for {formatMoney(c.amount)}{c.approvedAmount != null && `, we agreed to ${formatMoney(c.approvedAmount)}`}</span>{c.reply && <span className="block text-stone-700">{c.reply}</span>}</span>
      <StatusBadge status={c.status} />
    </Row>
  ))}</List>;
}

function Keys() {
  const api = useApiClient();
  const { data, mutate } = useApi<ApiKey[]>("/portal/api-keys");
  const [name, setName] = useState("");
  const [made, setMade] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ApiKey | null>(null);
  const create = (e: FormEvent) => {
    e.preventDefault();
    void api.post<ApiKey & { key: string }>("/portal/api-keys", { name }).then((k) => { setMade(k.key); setName(""); return mutate(); }).catch(failed("No key was made"));
  };
  const example = `curl ${API_URL}/v1/shipments \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -H "Idempotency-Key: order-1001" \\\n  -d '{"receiverName":"Wanjiru","receiverPhone":"0712345678",\n       "destination":"Sarit Centre, Westlands","paymentMethod":"COD",\n       "reference":"1001"}'`;
  return (
    <>
      <form onSubmit={create} className="flex flex-wrap items-end gap-3">
        <TextField label="Name for a new key" required maxLength={60} placeholder="My online shop" className="w-full sm:w-72" value={name} onChange={setName} />
        <Button type="submit" className="h-10">Make key</Button>
      </form>
      {made && (
        <div role="status" className="mt-4 rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm">
          <p className="font-semibold">Copy this key now. It can&apos;t be shown again.</p>
          <p className="mt-2 break-all font-mono">{made}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void navigator.clipboard.writeText(made).then(() => toast.success("Copied"))}><Copy /> Copy</Button>
        </div>
      )}
      {data && data.length > 0 && <List>{data.map((k) => <Row key={k.id}><span><span className="font-semibold">{k.name}</span> <span className="font-mono text-stone-700">…{k.hint}</span><span className="block text-stone-700">{k.lastUsedAt ? `Last used ${formatAgo(k.lastUsedAt)}` : "Never used"}</span></span><Button variant="ghost" size="icon" aria-label={`Delete ${k.name}`} onClick={() => setRemoving(k)}><Trash2 /></Button></Row>)}</List>}
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold">How your developer uses it</summary>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-ink p-4 text-xs text-white">{example}</pre>
        <p className="mt-3 text-stone-700">Follow a shipment with <code>GET /v1/shipments/TRACKING_NUMBER</code>, find an order with <code>GET /v1/shipments?reference=1001</code>, and get a price with <code>POST /v1/quote</code>. Keep the key on your server, never in a web page or app.</p>
      </details>
      <ConfirmDialog open={Boolean(removing)} onClose={() => setRemoving(null)} title={`Delete ${removing?.name}?`} confirmLabel="Delete key" onConfirm={() => removing && void api.delete(`/portal/api-keys/${removing.id}`).then(() => { setRemoving(null); return mutate(); }).catch(failed("Not deleted"))}>
        Any website that uses it stops booking straight away.
      </ConfirmDialog>
    </>
  );
}

export default function BusinessPage() {
  const { data: account, error, mutate } = useApi<Account>("/portal/account");
  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm font-medium text-brand-strong hover:underline"><ArrowLeft aria-hidden className="size-4" /> My shipments</Link>
      <h1 className="font-display mb-6 mt-3 text-5xl">My business</h1>
      {!account ? error ? <ErrorState error={error} onRetry={() => void mutate()} /> : <Skeleton className="h-96" /> : (
        <div className="space-y-4">
          <Panel title="Details"><Details account={account} onSaved={() => void mutate()} /></Panel>
          {account.options.goods && <Panel title="Money we collected for you"><Money /></Panel>}
          {account.accountEnabled && <Panel title="Monthly account" note={<>You owe {formatMoney(account.owed)}{account.accountLimit != null && ` of a limit of ${formatMoney(account.accountLimit)}`}.</>}><Invoices /></Panel>}
          <Panel title="Saved receivers"><Addresses /></Panel>
          <Panel title="Claims"><Claims /></Panel>
          <Panel title="Connect your website" note="Let your online shop book deliveries by itself."><Keys /></Panel>
        </div>
      )}
    </div>
  );
}
