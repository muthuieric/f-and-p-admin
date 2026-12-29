"use client";

import { useUser } from "@clerk/nextjs";
import { FileSignature, FileSpreadsheet, MapPin, MoreHorizontal, Package, Plus, Store } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar, toOptions } from "@/components/common/FilterBar";
import { PageHeader, StatusBadge } from "@/components/common/states";
import { ConfirmDialog } from "@/components/common/form";
import { ClaimForm } from "@/components/shipments/ClaimForm";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useList } from "@/hooks/use-list";
import { useApiClient } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { errorMessage } from "@/lib/http";
import { useRealtime } from "@/lib/realtime";
import { formatWindow } from "@/lib/slots";
import { SHIPMENT_STATUSES } from "@/lib/status";
import type { Shipment } from "@/types";

function Actions({ s, onClaim, onReturn }: { s: Shipment; onClaim: (s: Shipment) => void; onReturn: (s: Shipment) => void }) {
  const receipt = () => import("@/lib/pdf").then((pdf) => pdf.saveReceipt(s)).catch(() => void toast.error("The receipt wasn't downloaded"));
  const canPay = s.paymentStatus !== "Paid" && s.status !== "Failed" && s.paymentMethod !== "Account" && s.paymentMethod !== "Deduct";
  const canReturn = s.status === "Failed" && s.failedFrom !== "Pending" && !s.returnedBy && !s.returnOfId;
  return (
    <div className="flex flex-wrap gap-2">
      {canPay && (
        <Button asChild size="sm" variant={s.paymentMethod === "COD" ? "outline" : "default"}>
          <Link href={`/payment?shipment=${s.id}`}>Pay now</Link>
        </Button>
      )}
      <Button asChild size="sm" variant="outline">
        <Link href={`/track?number=${s.trackingNumber}`}><MapPin /> Track</Link>
      </Button>
      {(s.signatureUrl ?? s.photoUrl) && (
        <Button asChild size="sm" variant="outline">
          <a href={(s.signatureUrl ?? s.photoUrl)!} target="_blank" rel="noopener noreferrer"><FileSignature /> Proof</a>
        </Button>
      )}
      {canReturn && <Button size="sm" variant="outline" onClick={() => onReturn(s)}>Return to me</Button>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="sm" variant="outline" aria-label={`More for ${s.trackingNumber}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild><Link href={`/portal/create?again=${s.id}`}>Book again</Link></DropdownMenuItem>
          {s.paymentStatus === "Paid" && s.paymentMethod !== "Account" && <DropdownMenuItem onSelect={() => void receipt()}>Download receipt</DropdownMenuItem>}
          {s.status !== "Pending" && !s.claim && <DropdownMenuItem onSelect={() => onClaim(s)}>Report a problem</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

const Code = ({ s }: { s: Shipment }) =>
  s.deliveryCode ? (
    <p className="mt-2 text-xs text-stone-700">
      Delivery code <strong className="mx-0.5 rounded bg-brand-soft px-1.5 py-0.5 font-mono text-sm tracking-widest text-ink">{s.deliveryCode}</strong>. Give it to the receiver only.
    </p>
  ) : null;

/** Agreed time, money collected, and where a failed package went. */
const Extra = ({ s }: { s: Shipment }) => (
  <>
    {!["Delivered", "Failed"].includes(s.status) && s.deliverFrom && <p className="mt-1 text-xs text-stone-700">Planned for {formatWindow(s.deliverFrom, s.deliverTo)}</p>}
    {s.goodsAmount != null && <p className="mt-1 text-xs text-stone-700">{s.goodsStatus === "Paid" ? "Collected" : "To collect"}: {formatMoney(s.goodsAmount)}</p>}
    {s.returnedBy && <p className="mt-1 text-xs text-stone-700">Coming back as <span className="font-mono">{s.returnedBy.trackingNumber}</span></p>}
    {s.rating != null && <p className="mt-1 text-xs text-stone-700">Receiver&apos;s rating: {s.rating} of 5</p>}
  </>
);

export default function CustomerPortal() {
  const { user } = useUser();
  const list = useList<Shipment>("/portal/my-shipments", ["q", "status"]);
  useRealtime({ payment_update: () => void list.mutate() });
  const api = useApiClient();
  const [claiming, setClaiming] = useState<Shipment | null>(null);
  const [returning, setReturning] = useState<Shipment | null>(null);
  const sendBack = async (s: Shipment) => {
    setReturning(null);
    try {
      const { trackingNumber } = await api.post<{ trackingNumber: string }>(`/portal/my-shipments/${s.id}/return`, {});
      toast.success(`${trackingNumber} brings it back to you`);
      void list.mutate();
    } catch (error) {
      toast.error("The return wasn't booked", { description: errorMessage(error) });
    }
  };
  const actions = (s: Shipment) => <Actions s={s} onClaim={setClaiming} onReturn={setReturning} />;
  const book = <Button asChild><Link href="/portal/create"><Plus /> New shipment</Link></Button>;
  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader title="My shipments" description={user?.firstName ? `Signed in as ${user.firstName}` : undefined}>{book}<Button asChild variant="outline"><Link href="/portal/bulk"><FileSpreadsheet /> Book many</Link></Button><Button asChild variant="outline"><Link href="/portal/business"><Store /> My business</Link></Button></PageHeader>
      <DataTable
        list={list}
        caption="My shipments"
        empty={{ icon: Package, title: "No shipments yet", hint: "Book your first pickup and follow it here.", action: book }}
        filters={<FilterBar list={list} searchLabel="Search tracking number, receiver or address" filters={[{ name: "status", label: "Status", options: toOptions(SHIPMENT_STATUSES) }]} />}
        columns={[
          { header: "Tracking", cell: (s) => <><p className="font-mono font-bold">{s.trackingNumber}</p><p className="text-xs text-stone-600">{formatDate(s.createdAt)}{s.reference && `, order ${s.reference}`}</p></> },
          { header: "Status", cell: (s) => <><StatusBadge status={s.status} />{s.status === "Failed" && s.failureReason && <p className="mt-1 text-xs text-red-900">{s.failureReason}</p>}<Extra s={s} /><Code s={s} /></> },
          { header: "To", cell: (s) => <><p className="font-medium">{s.receiverName}</p><p className="max-w-64 truncate text-xs text-stone-600">{s.destination}</p></> },
          { header: "Payment", cell: (s) => <><StatusBadge status={s.paymentStatus} /><p className="mt-1 text-xs text-stone-600">{s.amountDue != null && formatMoney(s.amountDue)}</p></> },
          { header: "Actions", srOnly: true, cell: actions },
        ]}
        card={(s) => (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2"><span className="font-mono font-bold">{s.trackingNumber}</span><StatusBadge status={s.status} /></div>
            <p className="text-sm"><span className="font-medium">{s.receiverName}</span>, {s.destination}</p>
            {s.status === "Failed" && s.failureReason && <p className="text-sm text-red-900">{s.failureReason}</p>}
            <StatusBadge status={s.paymentStatus} prefix="Payment" />
            <Code s={s} />
            <Extra s={s} />
            {actions(s)}
          </div>
        )}
      />
      {claiming && <ClaimForm key={claiming.id} shipment={claiming} onClose={() => setClaiming(null)} onDone={() => void list.mutate()} />}
      <ConfirmDialog open={Boolean(returning)} onClose={() => setReturning(null)} title={`Return ${returning?.trackingNumber} to you?`} confirmLabel="Return it" onConfirm={() => returning && void sendBack(returning)}>
        The receiver can no longer choose a new time. The return has its own delivery price.
      </ConfirmDialog>
    </div>
  );
}
