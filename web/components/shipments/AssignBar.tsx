"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SelectField } from "@/components/common/form";
import { Button } from "@/components/ui/button";
import { useApiClient } from "@/lib/api";
import { errorMessage } from "@/lib/http";
import type { DriverOption } from "@/types";

interface Result {
  assigned: string[];
  skipped: { id: string; trackingNumber: string | null; reason: string }[];
}

/** Appears once shipments are ticked, to give them all to one driver. */
export function AssignBar({ ids, drivers, onDone, onClear }: { ids: string[]; drivers: DriverOption[]; onDone: () => void; onClear: () => void }) {
  const api = useApiClient();
  const [driverId, setDriverId] = useState("");
  const [busy, setBusy] = useState(false);
  if (!ids.length) return null;

  const assign = async () => {
    setBusy(true);
    try {
      const { assigned, skipped } = await api.post<Result>("/shipments/assign", { shipmentIds: ids, driverId });
      const name = drivers.find((d) => d.id === driverId)?.name ?? "the driver";
      if (assigned.length) toast.success(`${assigned.length} ${assigned.length === 1 ? "shipment" : "shipments"} given to ${name}`);
      if (skipped.length) toast.warning(`${skipped.length} not assigned`, { description: skipped.slice(0, 5).map((s) => `${s.trackingNumber ?? "Unknown"}: ${s.reason}`).join(". ") });
      onDone();
    } catch (error) {
      toast.error("Nothing was assigned", { description: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="region" aria-label="Assign selected shipments" className="sticky bottom-4 z-30 mt-4 flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-xl ring-2 ring-ink">
      <p aria-live="polite" className="mr-auto self-center font-semibold">{ids.length} selected</p>
      <SelectField label="Driver" className="w-56" value={driverId} onChange={setDriverId} options={drivers.filter((d) => d.status === "Active").map((d) => ({ value: d.id, label: d.name }))} />
      <Button className="h-10" disabled={!driverId || busy} onClick={() => void assign()}>{busy && <Loader2 aria-hidden className="animate-spin" />} Assign</Button>
      <Button className="h-10" variant="outline" disabled={busy} onClick={onClear}>Clear</Button>
    </div>
  );
}
