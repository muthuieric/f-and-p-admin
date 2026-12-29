"use client";

import { useState } from "react";
import type { DailyCount } from "@/types";
import { cn } from "@/lib/utils";

const day = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi", ...options });

/** A round axis top at or above the largest value, that halves to a whole number. */
export function axisTop(max: number) {
  if (max <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].map((m) => m * unit).find((top) => top >= max && top % 2 === 0)!;
}

/** Booked and delivered per day. Delivered is the story, so it gets the colour; booked is the grey context. */
export function DailyChart({ days }: { days: DailyCount[] }) {
  const [active, setActive] = useState<number | null>(null);
  const top = axisTop(Math.max(...days.flatMap((d) => [d.booked, d.delivered])));
  const shown = active == null ? null : days[active];
  const total = (key: "booked" | "delivered") => days.reduce((sum, d) => sum + d[key], 0);

  return (
    <div>
      <div className="flex min-h-10 flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        {([["booked", "Booked", "bg-[#958c82]"], ["delivered", "Delivered", "bg-[#f04e12]"]] as const).map(([key, label, swatch]) => (
          <span key={key} className="flex items-center gap-2">
            <span aria-hidden className={cn("size-3 rounded-[3px]", swatch)} />
            {label} <strong className="tabular-nums">{shown ? shown[key] : total(key)}</strong>
          </span>
        ))}
        <span className="text-stone-600">{shown ? day(shown.date, { weekday: "long", day: "numeric", month: "short" }) : `in ${days.length} days`}</span>
      </div>

      <div aria-hidden className="relative mt-3 h-44 pl-7" onPointerLeave={() => setActive(null)}>
        {[1, 0.5, 0].map((at) => (
          <div key={at} className={cn("absolute inset-x-0 flex items-center", at ? "text-stone-200" : "text-stone-400")} style={{ bottom: `${at * 100}%` }}>
            <span className="absolute left-0 -translate-y-px bg-white pr-1 text-xs tabular-nums text-stone-600">{top * at}</span>
            <span className="ml-7 flex-1 border-t border-current" />
          </div>
        ))}
        <div className="relative flex h-full">
          {days.map((d, i) => (
            <div key={d.date} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} className={cn("flex h-full flex-1 items-end justify-center gap-0.5 rounded-t-lg", active === i && "bg-ground/70")}>
              <span className="w-[32%] max-w-3.5 rounded-t bg-[#958c82]" style={{ height: `${(d.booked / top) * 100}%` }} />
              <span className="w-[32%] max-w-3.5 rounded-t bg-[#f04e12]" style={{ height: `${(d.delivered / top) * 100}%` }} />
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="mt-2 flex pl-7 text-xs text-stone-600">
        {days.map((d, i) => (
          <span key={d.date} className={cn("flex-1 text-center tabular-nums", (days.length - 1 - i) % 2 && "max-sm:invisible")}>{day(d.date, { day: "numeric" })}</span>
        ))}
      </div>

      <table className="sr-only">
        <caption>Shipments booked and delivered per day</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">Booked</th><th scope="col">Delivered</th></tr></thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}><th scope="row">{day(d.date, { day: "numeric", month: "long" })}</th><td>{d.booked}</td><td>{d.delivered}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
