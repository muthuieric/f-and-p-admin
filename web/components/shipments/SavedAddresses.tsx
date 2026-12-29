"use client";

import { SelectField } from "@/components/common/form";
import { useApi } from "@/lib/api";
import type { SavedAddress } from "@/types";

/** Fills in a person and place used before. Hidden until there is one. */
export function SavedAddresses({ label, onPick }: { label: string; onPick: (a: SavedAddress) => void }) {
  const { data } = useApi<SavedAddress[]>("/portal/addresses", { revalidateOnFocus: false });
  if (!data?.length) return null;
  return (
    <SelectField label={label} className="sm:col-span-2" value="" onChange={(id) => { const a = data.find((x) => x.id === id); if (a) onPick(a); }} options={data.map((a) => ({ value: a.id, label: `${a.name}, ${a.address}`.slice(0, 90) }))} />
  );
}
