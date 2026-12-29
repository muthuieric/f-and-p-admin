import { Suspense, type ReactNode } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { TwoStepGate } from "@/components/layout/TwoStepGate";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <TwoStepGate>
    <div className="flex h-dvh bg-ground">
      <a href="#content" className="sr-only z-50 rounded bg-white px-4 py-2 font-medium focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <Sidebar />
      <main id="content" className="relative min-w-0 flex-1 overflow-y-auto p-4 pt-18 lg:p-7">
        {/* List pages read their filters from the URL, which Next requires a boundary for */}
        <Suspense>{children}</Suspense>
      </main>
    </div>
    </TwoStepGate>
  );
}
