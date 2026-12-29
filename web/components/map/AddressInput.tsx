"use client";

import { Loader2, MapPin, MapPinned } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { Field } from "@/components/common/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { LatLng } from "@/types";

const LocationPicker = dynamic(() => import("./LocationPicker").then((m) => m.LocationPicker), { ssr: false });

export interface Place extends LatLng {
  label: string;
}
export interface Address {
  text: string;
  /** Known only when the address was picked from a suggestion or the map */
  point: LatLng | null;
}

export function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/** Address field with suggestions around Nairobi and a map picker. Free text always works. */
export function AddressInput({ label, value, onChange, error, required, placeholder }: { label: string; value: Address; onChange: (v: Address) => void; error?: string; required?: boolean; placeholder?: string }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [picking, setPicking] = useState(false);
  const query = useDebounced(value.text.trim(), 350);

  const wanted = open && !value.point && query.length >= 3;
  const { data, isLoading } = useApi<Place[]>(wanted ? `/geo/search?q=${encodeURIComponent(query)}` : null, { revalidateOnFocus: false });
  const places = wanted ? data ?? [] : [];

  const choose = (p: Place) => {
    onChange({ text: p.label, point: { lat: p.lat, lng: p.lng } });
    setOpen(false);
    setActive(-1);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!places.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((active + (e.key === "ArrowDown" ? 1 : places.length)) % places.length);
    } else if (e.key === "Enter" && places[active]) {
      e.preventDefault();
      choose(places[active]);
    } else if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(false);
    }
  };

  const hint = value.point ? "Pinned on the map: live ETA and arrival alerts will work." : "Choose a suggestion or pin it on the map to get live ETAs.";
  return (
    <Field label={label} error={error} hint={hint}>
      {(field) => (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Input
              {...field}
              role="combobox"
              aria-expanded={places.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={active >= 0 && places[active] ? `${listId}-${active}` : undefined}
              autoComplete="off"
              required={required}
              maxLength={400}
              placeholder={placeholder}
              value={value.text}
              onChange={(e) => {
                onChange({ text: e.target.value, point: null });
                setOpen(true);
                setActive(-1);
              }}
              onKeyDown={onKeyDown}
              onBlur={() => setOpen(false)}
              className="h-10 bg-white pr-9"
            />
            {isLoading ? (
              <Loader2 aria-hidden className="absolute right-3 top-3 size-4 animate-spin text-stone-500" />
            ) : (
              value.point && <MapPin aria-hidden className="absolute right-3 top-3 size-4 text-emerald-700" />
            )}
            {places.length > 0 && (
              <ul id={listId} role="listbox" aria-label="Suggested addresses" className="absolute inset-x-0 top-11 z-20 max-h-64 overflow-y-auto rounded-md border border-stone-300 bg-white py-1 shadow-lg">
                {places.map((p, i) => (
                  <li
                    key={`${p.lat},${p.lng},${i}`}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    // Runs before the input loses focus, which would close the list
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(p);
                    }}
                    className={cn("cursor-pointer px-3 py-2.5 text-sm hover:bg-brand-soft", i === active && "bg-brand-soft")}
                  >
                    {p.label}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Button type="button" variant="outline" size="icon-lg" aria-label={`Pick ${label.toLowerCase()} on the map`} onClick={() => setPicking(true)}>
            <MapPinned />
          </Button>
          <Dialog open={picking} onOpenChange={setPicking}>
            <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-2xl">
              <DialogHeader className="p-4">
                <DialogTitle>{label}</DialogTitle>
                <DialogDescription>Select a point on the map, or drag the pin to adjust it.</DialogDescription>
              </DialogHeader>
              <LocationPicker
                initial={value.point}
                onConfirm={(address) => {
                  onChange(address);
                  setPicking(false);
                }}
              />
            </DialogContent>
          </Dialog>
        </div>
      )}
    </Field>
  );
}
