"use client";

import { useApi } from "@/lib/api";
import type { SuggestedDriver } from "@/types";

const detail = (d: SuggestedDriver) =>
  [d.distanceKm != null ? `${d.distanceKm} km away` : d.recent ? "Online" : "Location not recent", d.openJobs === 1 ? "1 open job" : `${d.openJobs || "no"} open jobs`].join(", ");

/** The best riders for one shipment. One press assigns the job. */
export function SuggestedDrivers({ shipmentId, onChoose }: { shipmentId: string; onChoose: (driverId: string) => void }) {
  const { data } = useApi<SuggestedDriver[]>(`/shipments/${shipmentId}/suggested-drivers`);
  if (!data?.length) return null;
  return (
    <div className="border-t border-stone-200 px-5 py-4">
      <h3 className="mb-2 text-sm font-semibold text-ink">Suggested drivers</h3>
      <ul className="space-y-2">
        {data.slice(0, 3).map((d) => (
          <li key={d.id}>
            <button type="button" onClick={() => onChoose(d.id)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-stone-300 px-3 py-2 text-left text-sm hover:border-ink hover:bg-brand-soft">
              <span><span className="block font-semibold">{d.name}</span><span className="text-stone-700">{detail(d)}</span></span>
              <span className="font-semibold text-brand-strong">Assign</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
