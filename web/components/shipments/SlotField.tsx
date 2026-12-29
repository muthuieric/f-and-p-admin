"use client";

import { useMemo } from "react";
import { SelectField } from "@/components/common/form";
import { openSlots, type SlotChoice } from "@/lib/slots";

const key = (s: SlotChoice) => `${s.date}/${s.slot}`;

export function SlotField({ label, value, onChange, anyLabel, className }: { label: string; value: SlotChoice | null; onChange: (v: SlotChoice | null) => void; /** Leave out if a time is required */ anyLabel?: string; className?: string }) {
  const slots = useMemo(() => openSlots(), []);
  return (
    <SelectField
      label={label}
      className={className}
      value={value ? key(value) : anyLabel ? "any" : ""}
      onChange={(v) => {
        const s = slots.find((x) => key(x) === v);
        onChange(s ? { date: s.date, slot: s.slot } : null);
      }}
      options={[...(anyLabel ? [{ value: "any", label: anyLabel }] : []), ...slots.map((s) => ({ value: key(s), label: s.label }))]}
    />
  );
}
