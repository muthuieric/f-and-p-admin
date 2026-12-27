"use client";

import { ClipboardList } from "lucide-react";
import Link from "next/link";
import { describeAudit } from "@/components/common/AuditTrail";
import { DataTable } from "@/components/common/DataTable";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/states";
import { useList } from "@/hooks/use-list";
import { formatDateTime } from "@/lib/format";
import type { AuditEntry } from "@/types";

const TYPES = ["shipment", "driver", "vehicle", "route", "user", "payment"];

const Entity = ({ e }: { e: AuditEntry }) =>
  e.entityType === "shipment" && e.action !== "shipment.deleted" ? (
    <Link href={`/shipments?open=${e.entityId}`} className="text-blue-800 underline underline-offset-2">Open shipment</Link>
  ) : (
    <span className="font-mono text-xs">{e.entityType} {String(e.metadata?.trackingNumber ?? e.entityId.slice(-8))}</span>
  );

export default function AuditPage() {
  const list = useList<AuditEntry>("/audit", ["entityType"], { limit: 50 });
  return (
    <>
      <PageHeader title="Audit log" description="Who changed what, and when. Entries can't be edited." />
      <DataTable
        list={list}
        caption="Audit log"
        empty={{ icon: ClipboardList, title: "Nothing recorded yet", hint: "Changes to shipments, drivers, vehicles and roles appear here." }}
        filters={<FilterBar list={list} filters={[{ name: "entityType", label: "Type", options: TYPES.map((t) => ({ value: t, label: t === "route" ? "Zone" : t[0].toUpperCase() + t.slice(1) })) }]} />}
        columns={[
          { header: "When", className: "whitespace-nowrap", cell: (e) => formatDateTime(e.createdAt) },
          { header: "Change", cell: (e) => <span className="font-medium text-slate-950">{describeAudit(e)}</span> },
          { header: "Item", cell: (e) => <Entity e={e} /> },
          { header: "By", cell: (e) => <><p className="capitalize">{e.actorRole ?? "system"}</p>{e.actorId && <p className="font-mono text-xs text-slate-600">{e.actorId.slice(-8)}</p>}</> },
          { header: "Reference", cell: (e) => <span className="font-mono text-xs text-slate-600">{e.correlationId?.slice(0, 8)}</span> },
        ]}
        card={(e) => (
          <div className="space-y-1 text-sm">
            <p className="font-medium">{describeAudit(e)}</p>
            <p className="text-slate-700">{formatDateTime(e.createdAt)} · {e.actorRole ?? "system"}</p>
            <Entity e={e} />
          </div>
        )}
      />
    </>
  );
}
