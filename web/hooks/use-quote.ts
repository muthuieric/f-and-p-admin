"use client";

import useSWR from "swr";
import { useApiClient } from "@/lib/api";
import type { Address } from "@/components/map/AddressInput";
import type { Quote } from "@/types";

/**
 * The price for a booking that hasn't been made yet. Null until both addresses are pinned.
 * Customers also send the typed addresses, so a pin in the wrong place is noticed here.
 */
export function useQuote(pickup: Address, destination: Address, weight: string, { checkPins = false } = {}) {
  const { point: from } = pickup;
  const { point: to } = destination;
  const typed = checkPins ? { pickupAddress: pickup.text, destination: destination.text } : {};
  const api = useApiClient();
  const { data, mutate } = useSWR<Quote>(
    from && to ? ["quote", from.lat, from.lng, to.lat, to.lng, weight, typed.pickupAddress, typed.destination] : null,
    () => api.post<Quote>("/portal/quote", { pickupLat: from!.lat, pickupLng: from!.lng, destLat: to!.lat, destLng: to!.lng, weight, ...typed }),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  return data ? { ...data, refresh: mutate } : null;
}
