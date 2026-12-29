"use client";

import { Skeleton } from "./states";
import { useApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { AuditEntry, Page } from "@/types";

const LABELS: Record<string, string> = {
  "shipment.created": "Created",
  "shipment.updated": "Details edited",
  "shipment.accepted": "Accepted by rider",
  "shipment.arrived": "Rider arrived",
  "shipment.pod_added": "Proof of delivery added",
  "shipment.deleted": "Shipment deleted",
  "payment.requested": "M-Pesa prompt sent",
  "payment.paid": "Payment received",
  "payment.failed": "Payment failed",
  "payment.mismatch": "Paid amount does not match",
  "payment.unmatched_callback": "Payment with no matching shipment",
  "user.role_changed": "Role changed",
  "shipment.pinned": "Receiver pinned their location",
  "shipment.rated": "Receiver rated the delivery",
  "rider_pay.updated": "Rider pay changed",
  "customer.updated": "Customer details edited",
  "customer.account_changed": "Monthly account changed",
  "payout.recorded": "Payout to shop recorded",
  "invoice.created": "Invoice made",
  "invoice.paid": "Invoice paid",
  "claim.opened": "Claim made",
  "claim.approved": "Claim approved",
  "claim.rejected": "Claim rejected",
  "api_key.created": "Website key made",
  "api_key.deleted": "Website key deleted",
  "pricing.updated": "Prices changed",
};

export function describeAudit({ action, metadata: m }: Pick<AuditEntry, "action" | "metadata">) {
  if (action === "shipment.status_changed") return `${m?.from} → ${m?.to}`;
  if (action === "user.role_changed") return `Role changed to ${m?.role ?? "customer"}`;
  const label = LABELS[action] ?? action.replace(/[._]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  return Array.isArray(m?.fields) && m.fields.length ? `${label}: ${m.fields.join(", ")}` : label;
}

export function AuditTrail({ entityId }: { entityId: string }) {
  const { data, error } = useApi<Page<AuditEntry>>(`/audit?entityId=${encodeURIComponent(entityId)}&limit=50`);
  if (error && !data) return <p className="text-sm text-red-800">{error.message}</p>;
  if (!data) return <Skeleton className="h-24 w-full" />;
  if (!data.data.length) return <p className="text-sm text-stone-600">No activity recorded yet. Changes made from now on appear here.</p>;
  return (
    <ol className="space-y-3 border-l-2 border-stone-200 pl-4">
      {data.data.map((e) => (
        <li key={e.id} className="relative text-sm before:absolute before:-left-[21px] before:top-1.5 before:size-2 before:rounded-full before:bg-stone-500">
          <p className="font-medium text-ink">{describeAudit(e)}</p>
          <p className="text-xs text-stone-600">
            {formatDateTime(e.createdAt)} · {e.actorRole ?? "system"}
            {typeof e.metadata?.occurredAt === "string" && ` · done ${formatDateTime(e.metadata.occurredAt)} without a signal`}
          </p>
        </li>
      ))}
    </ol>
  );
}
