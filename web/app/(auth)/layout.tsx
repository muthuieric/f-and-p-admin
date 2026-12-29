import type { ReactNode } from "react";
import { BodaRider, Skyline } from "@/components/brand/Illustrations";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand pt-14 lg:flex">
        <Skyline className="absolute inset-x-0 bottom-10 h-1/2 w-full text-[#f0480c]" />
        <p className="font-display relative px-12 text-6xl uppercase xl:text-7xl">Book it. Watch it arrive.</p>
        <div className="relative">
          <BodaRider className="mx-auto w-3/5 max-w-lg" />
          <div aria-hidden className="h-10 bg-ink"><div className="translate-y-4.5 border-t-4 border-dashed border-white/50" /></div>
        </div>
      </div>
      <div className="flex items-center justify-center px-4 py-12">{children}</div>
    </div>
  );
}
