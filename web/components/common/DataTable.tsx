"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { ListState } from "@/hooks/use-list";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, Skeleton } from "./states";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  /** Hide the header text visually, e.g. for an actions column */
  srOnly?: boolean;
}

interface Props<T> {
  list: ListState<T>;
  columns: Column<T>[];
  /** Stacked layout for narrow screens */
  card: (row: T) => ReactNode;
  caption: string;
  empty: { icon: LucideIcon; title: string; hint?: string; action?: ReactNode };
  filters?: ReactNode;
  onOpen?: (row: T) => void;
  /** Adds tick boxes for acting on several rows */
  selection?: { ids: string[]; onChange: (ids: string[]) => void; label: (row: T) => string; canSelect?: (row: T) => boolean };
}

/** One list layout for the whole admin: filters, skeleton, empty, error, rows, paging. */
export function DataTable<T extends { id: string }>({ list, columns, card, caption, empty, filters, onOpen, selection }: Props<T>) {
  const { rows, pageInfo, error, isFiltered } = list;
  const [active, setActive] = useState(-1);

  const move = (step: number) => {
    if (!rows?.length) return;
    const next = Math.min(Math.max(active + step, 0), rows.length - 1);
    setActive(next);
    document.getElementById(`row-${rows[next].id}`)?.scrollIntoView({ block: "nearest" });
  };
  useShortcuts(onOpen ? { j: () => move(1), k: () => move(-1), o: () => rows?.[active] && onOpen(rows[active]) } : {});

  const selectable = selection ? (rows ?? []).filter((r) => selection.canSelect?.(r) ?? true) : [];
  const allTicked = selectable.length > 0 && selectable.every((r) => selection!.ids.includes(r.id));
  const tick = (row: T) =>
    selection && (
      <input
        type="checkbox"
        aria-label={`Select ${selection.label(row)}`}
        disabled={!selectable.includes(row)}
        checked={selection.ids.includes(row.id)}
        onChange={(e) => selection.onChange(e.target.checked ? [...selection.ids, row.id] : selection.ids.filter((id) => id !== row.id))}
        className="size-5 accent-ink disabled:opacity-30"
      />
    );

  let body: ReactNode;
  if (!rows && error) {
    body = <ErrorState error={error} onRetry={() => void list.mutate()} />;
  } else if (!rows) {
    body = (
      <div role="status" aria-label={`Loading ${caption}`} className="divide-y divide-stone-200">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-6 px-4 py-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="hidden h-4 flex-1 sm:block" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    );
  } else if (!rows.length) {
    body = isFiltered ? (
      <EmptyState icon={empty.icon} title="Nothing matches these filters" action={<Button variant="outline" onClick={list.reset}>Clear filters</Button>}>
        Try a different search or remove a filter.
      </EmptyState>
    ) : (
      <EmptyState icon={empty.icon} title={empty.title} action={empty.action}>
        {empty.hint}
      </EmptyState>
    );
  } else {
    body = (
      <div className={cn("transition-opacity", list.isLoading && "opacity-60")} aria-busy={list.isLoading}>
        <ul className="divide-y divide-stone-200 lg:hidden">
          {rows.map((row) => (
            <li key={row.id} className={cn("p-4", selection && "flex gap-3")}>
              {tick(row)}
              {selection ? <div className="min-w-0 flex-1">{card(row)}</div> : card(row)}
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead className="border-b border-stone-200 text-left text-xs font-semibold text-stone-700">
              <tr>
                {selection && (
                  <th scope="col" className="w-10 py-2.5 pl-4">
                    <input type="checkbox" aria-label="Select all on this page" disabled={!selectable.length} checked={allTicked} onChange={() => selection.onChange(allTicked ? [] : selectable.map((r) => r.id))} className="size-5 accent-ink" />
                  </th>
                )}
                {columns.map((c) => (
                  <th key={c.header} scope="col" className={cn("whitespace-nowrap px-4 py-2.5", c.className)}>
                    <span className={cn(c.srOnly && "sr-only")}>{c.header}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {rows.map((row, i) => (
                <tr
                  key={row.id}
                  id={`row-${row.id}`}
                  onClick={(e) => {
                    // Let links, buttons and menus inside the row do their own thing
                    if (!(e.target as HTMLElement).closest("a,button,input,[role=menuitem]") && !window.getSelection()?.toString()) onOpen?.(row);
                  }}
                  className={cn("hover:bg-ground/60", onOpen && "cursor-pointer", i === active && "bg-brand-soft outline-2 -outline-offset-2 outline-ink")}
                >
                  {selection && <td className="py-3.5 pl-4 align-top">{tick(row)}</td>}
                  {columns.map((c) => (
                    <td key={c.header} className={cn("px-4 py-3.5 align-top", c.className)}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-white">
      {filters}
      {rows && error && (
        <p role="status" className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950">
          Showing the last loaded data. {error.message}{" "}
          <button className="font-semibold underline" onClick={() => void list.mutate()}>
            Retry
          </button>
        </p>
      )}
      {body}
      {pageInfo && rows && rows.length > 0 && (
        <nav aria-label={`${caption} pages`} className="flex items-center justify-between gap-3 border-t border-stone-200 px-4 py-2.5 text-sm text-stone-700">
          <span className="tabular-nums">
            {rows.length} of {pageInfo.total.toLocaleString("en-KE")}
          </span>
          <div className="flex gap-1.5">
            <Button variant="outline" size="icon" aria-label="First page" disabled={!pageInfo.prevCursor} onClick={list.goFirst}>
              <ChevronsLeft />
            </Button>
            <Button variant="outline" disabled={!pageInfo.prevCursor} onClick={list.goPrev}>
              <ChevronLeft /> Previous
            </Button>
            <Button variant="outline" disabled={!pageInfo.nextCursor} onClick={list.goNext}>
              Next <ChevronRight />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
