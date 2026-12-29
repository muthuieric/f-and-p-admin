import { cn } from "@/lib/utils";

/** The name on a strip of courier tape. `onBrand` inverts the strip for orange backgrounds. */
export function Logo({ suffix = "Courier", onBrand, className }: { suffix?: string; onBrand?: boolean; className?: string }) {
  return (
    <span className={cn("font-display inline-flex items-center gap-2 text-2xl", className)}>
      <span className={cn("-skew-x-12 px-2 py-1", onBrand ? "bg-ink text-brand" : "bg-brand text-ink")}>
        <span className="inline-block skew-x-12">F&amp;P</span>
      </span>
      {suffix}
    </span>
  );
}
