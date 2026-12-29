"use client";

import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";
import { SWRConfig } from "swr";
import { startErrorAlerts } from "@/lib/report-error";

export function Providers({ children }: { children: ReactNode }) {
  useEffect(startErrorAlerts, []);
  return (
    <SWRConfig value={{ revalidateOnFocus: true, focusThrottleInterval: 10_000 }}>
      {children}
      <Toaster position="bottom-right" richColors closeButton toastOptions={{ duration: 5000 }} />
    </SWRConfig>
  );
}
