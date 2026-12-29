"use client";

import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ListState } from "@/hooks/use-list";

export interface Filter {
  name: string;
  label: string;
  options: { value: string; label: string }[];
}

export const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

export function FilterBar<T>({ list, searchLabel, filters = [] }: { list: ListState<T>; searchLabel?: string; filters?: Filter[] }) {
  const applied = list.values.q ?? "";
  const [text, setText] = useState(applied);
  const sent = useRef(applied);

  // Follow changes made elsewhere: Clear, the back button, a shared link
  useEffect(() => {
    if (applied !== sent.current) {
      sent.current = applied;
      setText(applied);
    }
  }, [applied]);

  const { setFilter } = list;
  useEffect(() => {
    const value = text.trim();
    if (value === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = value;
      setFilter("q", value);
    }, 300);
    return () => clearTimeout(timer);
  }, [text, setFilter]);

  return (
    <div className="flex flex-col gap-2 border-b border-stone-200 p-3 sm:flex-row sm:flex-wrap sm:items-center">
      {searchLabel && (
        <div className="relative min-w-56 flex-1">
          <Search aria-hidden className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-500" />
          <Input
            data-search
            type="search"
            aria-label={searchLabel}
            placeholder={searchLabel}
            value={text}
            maxLength={100}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && e.currentTarget.blur()}
            className="h-10 bg-white pl-9"
          />
        </div>
      )}
      {filters.map((f) => (
        <Select key={f.name} value={list.values[f.name] || "all"} onValueChange={(v) => setFilter(f.name, v)}>
          <SelectTrigger aria-label={f.label} className="h-10! w-full bg-white sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{f.label}: all</SelectItem>
            {f.options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ))}
      {list.isFiltered && (
        <Button variant="ghost" className="h-10" onClick={list.reset}>
          <X aria-hidden /> Clear
        </Button>
      )}
    </div>
  );
}

export const focusSearch = () => document.querySelector<HTMLInputElement>("[data-search]")?.focus();
