"use client";

import { useUser } from "@clerk/nextjs";
import { FileSignature, MapPin, Package, Plus } from "lucide-react";
import Link from "next/link";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar, toOptions } from "@/components/common/FilterBar";
import { PageHeader, StatusBadge } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useList } from "@/hooks/use-list";
import { formatDate, formatMoney } from "@/lib/format";
import { useRealtime } from "@/lib/realtime";
import { SHIPMENT_STATUSES } from "@/lib/status";
import type { Shipment } from "@/types";

function Actions({ s }: { s: Shipment }) {
  const canPay = s.paymentStatus !== "Paid" && s.status !== "Failed";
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
    </div>
  );
}

const Code = ({ s }: { s: Shipment }) =>
  s.deliveryCode ? (
    <p className="mt-2 text-xs text-stone-700">
      Delivery code <strong className="mx-0.5 rounded bg-brand-soft px-1.5 py-0.5 font-mono text-sm tracking-widest text-ink">{s.deliveryCode}</strong>. Give it to the receiver only.
    </p>
  ) : null;

export default function CustomerPortal() {
  const { user } = useUser();
  const list = useList<Shipment>("/portal/my-shipments", ["q", "status"]);
  useRealtime({ payment_update: () => void list.mutate() });
  const book = <Button asChild><Link href="/portal/create"><Plus /> New shipment</Link></Button>;
  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader title="My shipments" description={user?.firstName ? `Signed in as ${user.firstName}` : undefined}>{book}</PageHeader>
      <DataTable
        list={list}
        caption="My shipments"
        empty={{ icon: Package, title: "No shipments yet", hint: "Book your first pickup and follow it here.", action: book }}
        filters={<FilterBar list={list} searchLabel="Search tracking number, receiver or address" filters={[{ name: "status", label: "Status", options: toOptions(SHIPMENT_STATUSES) }]} />}
        columns={[
          { header: "Tracking", cell: (s) => <><p className="font-mono font-bold">{s.trackingNumber}</p><p className="text-xs text-stone-600">{formatDate(s.createdAt)}</p></> },
          { header: "Status", cell: (s) => <><StatusBadge status={s.status} />{s.status === "Failed" && s.failureReason && <p className="mt-1 text-xs text-red-900">{s.failureReason}</p>}<Code s={s} /></> },
          { header: "To", cell: (s) => <><p className="font-medium">{s.receiverName}</p><p className="max-w-64 truncate text-xs text-stone-600">{s.destination}</p></> },
          { header: "Payment", cell: (s) => <><StatusBadge status={s.paymentStatus} /><p className="mt-1 text-xs text-stone-600">{s.amountDue != null && formatMoney(s.amountDue)}</p></> },
          { header: "Actions", srOnly: true, cell: (s) => <Actions s={s} /> },
        ]}
        card={(s) => (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2"><span className="font-mono font-bold">{s.trackingNumber}</span><StatusBadge status={s.status} /></div>
            <p className="text-sm"><span className="font-medium">{s.receiverName}</span>, {s.destination}</p>
            {s.status === "Failed" && s.failureReason && <p className="text-sm text-red-900">{s.failureReason}</p>}
            <StatusBadge status={s.paymentStatus} prefix="Payment" />
            <Code s={s} />
            <Actions s={s} />
          </div>
        )}
      />
    </div>
  );
}
