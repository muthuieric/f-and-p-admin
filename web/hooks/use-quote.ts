"use client";

import useSWR from "swr";
import { useApiClient } from "@/lib/api";
import type { LatLng, Quote } from "@/types";

/** The price for a booking that hasn't been made yet. Null until both addresses are pinned. */
export function useQuote(from: LatLng | null, to: LatLng | null, weight: string) {
  const api = useApiClient();
  const { data, mutate } = useSWR<Quote>(
    from && to ? ["quote", from.lat, from.lng, to.lat, to.lng, weight] : null,
    () => api.post<Quote>("/portal/quote", { pickupLat: from!.lat, pickupLng: from!.lng, destLat: to!.lat, destLng: to!.lng, weight }),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  return data ? { ...data, refresh: mutate } : null;
}
