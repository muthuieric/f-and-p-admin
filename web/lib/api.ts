"use client";

import { useAuth } from "@clerk/nextjs";
import { useMemo } from "react";
import useSWR, { type SWRConfiguration } from "swr";
import { request, type ApiError } from "./http";

export function useApiClient() {
  const { getToken } = useAuth();
  return useMemo(() => {
    const auth = { getToken: () => getToken() };
    return {
      get: <T>(path: string) => request<T>(path, auth),
      post: <T>(path: string, body: unknown, idempotencyKey: string = crypto.randomUUID()) =>
        request<T>(path, { ...auth, method: "POST", body, idempotencyKey }),
      put: <T>(path: string, body: unknown) => request<T>(path, { ...auth, method: "PUT", body, idempotencyKey: crypto.randomUUID() }),
      /** Links can't carry the sign-in token, so the file is fetched and then saved. */
      download: async (path: string, filename: string) => {
        const href = URL.createObjectURL(await request<Blob>(path, { ...auth, blob: true }));
        Object.assign(document.createElement("a"), { href, download: filename }).click();
        setTimeout(() => URL.revokeObjectURL(href), 10_000);
      },
      delete: (path: string) => request<void>(path, { ...auth, method: "DELETE" }),
    };
  }, [getToken]);
}

/** Cached read: shows the last known data straight away, then refreshes it. */
export function useApi<T>(path: string | null, options?: SWRConfiguration<T, ApiError>) {
  const api = useApiClient();
  return useSWR<T, ApiError>(path, (key: string) => api.get<T>(key), {
    shouldRetryOnError: false, // request() has already retried
    dedupingInterval: 2000,
    ...options,
  });
}
