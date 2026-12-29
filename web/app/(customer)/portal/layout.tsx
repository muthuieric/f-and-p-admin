"use client";

import { Package, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

const ITEMS = [
  { label: "My shipments", href: "/portal", icon: Package },
  { label: "New shipment", href: "/portal/create", icon: Plus },
];

export default function CustomerPortalLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-1 flex-col pb-20 md:pb-0">
      <main id="content" className="mx-auto w-full max-w-7xl flex-1">
        <Suspense>{children}</Suspense>
      </main>
      {/* Thumb-reach navigation; wider screens have the links on the page itself */}
      <nav aria-label="Portal" className="fixed inset-x-0 bottom-0 z-50 grid h-16 grid-cols-2 gap-2 bg-ink p-2 text-stone-300 md:hidden">
        {ITEMS.map(({ label, href, icon: Icon }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className="flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors hover:text-white focus-visible:outline-white aria-[current=page]:bg-brand aria-[current=page]:text-ink">
            <Icon aria-hidden className="size-5" /> {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
