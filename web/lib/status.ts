import { AlertTriangle, CheckCircle2, CircleDashed, PackageCheck, Truck, Warehouse, type LucideIcon } from "lucide-react";
import type { ShipmentStatus } from "@/types";

export const SHIPMENT_STATUSES: ShipmentStatus[] = ["Pending", "Collected", "Warehouse", "In Transit", "Delivered", "Failed"];

export type Tone = "amber" | "sky" | "violet" | "blue" | "green" | "red" | "slate";

/** Text on background is at least 7:1, so badges stay readable in bright light. */
export const TONES: Record<Tone, string> = {
  amber: "bg-amber-100 text-amber-900 border-amber-300",
  sky: "bg-sky-100 text-sky-900 border-sky-300",
  violet: "bg-violet-100 text-violet-900 border-violet-300",
  blue: "bg-blue-100 text-blue-900 border-blue-300",
  green: "bg-emerald-100 text-emerald-900 border-emerald-300",
  red: "bg-red-100 text-red-900 border-red-300",
  slate: "bg-slate-100 text-slate-800 border-slate-300",
};

export const STATUS_META: Record<string, { tone: Tone; icon?: LucideIcon }> = {
  // Shipments
  Pending: { tone: "amber", icon: CircleDashed },
  Collected: { tone: "sky", icon: PackageCheck },
  Warehouse: { tone: "violet", icon: Warehouse },
  "In Transit": { tone: "blue", icon: Truck },
  Delivered: { tone: "green", icon: CheckCircle2 },
  Failed: { tone: "red", icon: AlertTriangle },
  // Payments
  Paid: { tone: "green" },
  Mismatch: { tone: "red" },
  // Drivers and vehicles
  Active: { tone: "green" },
  "On Leave": { tone: "amber" },
  Inactive: { tone: "slate" },
  Operational: { tone: "green" },
  Maintenance: { tone: "amber" },
  Decommissioned: { tone: "slate" },
};
