"use client";

import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { SWRConfig } from "swr";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SWRConfig value={{ revalidateOnFocus: true, focusThrottleInterval: 10_000 }}>
      {children}
      <Toaster position="bottom-right" richColors closeButton toastOptions={{ duration: 5000 }} />
    </SWRConfig>
  );
}
