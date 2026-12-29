import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Pickup and drop-off joined by a line: a hollow dot, a dashed line, a filled dot. */
export function RouteLine({ from, to, className }: { from: ReactNode; to: ReactNode; className?: string }) {
  return (
    <div className={cn("grid grid-cols-[0.75rem_1fr] gap-x-2.5", className)}>
      <span aria-hidden className="relative">
        <span className="absolute left-0 top-1.5 size-2.5 rounded-full border-2 border-ink bg-white" />
        <span className="absolute -bottom-1.5 left-1 top-5 border-l-2 border-dashed border-stone-400" />
      </span>
      <div className="min-w-0 pb-2">{from}</div>
      <span aria-hidden className="relative">
        <span className="absolute left-0 top-1.5 size-2.5 rounded-full bg-brand ring-2 ring-ink" />
      </span>
      <div className="min-w-0">{to}</div>
    </div>
  );
}
