"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { useApi } from "@/lib/api";
import type { Page } from "@/types";

/** Filters and page position live in the URL, so views can be shared and survive reloads. */
export function useUrlParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const set = useCallback(
    (changes: Record<string, string | null | undefined>) => {
      // Read the live URL, so two updates in a row don't overwrite each other
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(changes)) {
        if (value && value !== "all") next.set(key, value);
        else next.delete(key);
      }
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router],
  );
  return { get: (key: string) => params.get(key) ?? "", set };
}

export function buildListPath(path: string, values: Record<string, string>) {
  const query = new URLSearchParams(Object.entries(values).filter(([, v]) => v));
  return query.size ? `${path}?${query}` : path;
}

/** A filterable, keyset-paginated list. `filters` names the URL params passed to the API. */
export function useList<T>(path: string, filters: string[], { limit = 25 }: { limit?: number } = {}) {
  const url = useUrlParams();
  const values = Object.fromEntries(filters.map((name) => [name, url.get(name)]));
  const key = buildListPath(path, { ...values, cursor: url.get("cursor"), direction: url.get("direction"), limit: String(limit) });
  const { data, error, isLoading, isValidating, mutate } = useApi<Page<T>>(key, { keepPreviousData: true });

  const firstPage = { cursor: null, direction: null };
  return useMemo(
    () => ({
      rows: data?.data,
      pageInfo: data?.pageInfo,
      error,
      isLoading,
      isValidating,
      mutate,
      values,
      isFiltered: Object.values(values).some(Boolean),
      setFilter: (name: string, value: string) => url.set({ [name]: value, ...firstPage }),
      reset: () => url.set({ ...Object.fromEntries(filters.map((f) => [f, null])), ...firstPage }),
      goFirst: () => url.set(firstPage),
      goNext: () => url.set({ cursor: data?.pageInfo.nextCursor, direction: null }),
      goPrev: () => url.set({ cursor: data?.pageInfo.prevCursor, direction: "prev" }),
    }),
    // `key` covers every URL value used above
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, error, isLoading, isValidating, mutate, key],
  );
}
export type ListState<T> = ReturnType<typeof useList<T>>;
