"use client";

import { UserButton } from "@clerk/nextjs";
import { Keyboard, Menu, Package, Store, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Kbd } from "@/components/common/states";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { cn } from "@/lib/utils";
import { ADMIN_SECTIONS } from "./admin-nav";

const PAGE_KEYS = [
  ["/", "Search the current list"],
  ["n", "New shipment"],
  ["j / k", "Move down / up the list"],
  ["o", "Open the highlighted row"],
  ["Esc", "Close a panel"],
  ["?", "Show this list"],
];

export function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const [showKeys, setShowKeys] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useShortcuts({
    "?": () => setShowKeys(true),
    ...Object.fromEntries(ADMIN_SECTIONS.map((s) => [`g ${s.key}`, () => router.push(s.href)])),
  });

  const item = "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-white";

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between bg-slate-950 px-4 text-white lg:hidden">
        <span className="font-bold">F&amp;P Dispatch</span>
        <div className="flex items-center gap-3">
          <UserButton />
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-expanded={isOpen}
            aria-controls="admin-nav"
            aria-label={isOpen ? "Close menu" : "Open menu"}
            className="grid size-11 place-items-center rounded-md focus-visible:outline-white"
          >
            {isOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      <aside
        id="admin-nav"
        className={cn(
          "fixed inset-y-0 left-0 z-20 flex w-60 flex-col bg-slate-950 pt-14 text-slate-200 transition-[transform,visibility] lg:visible lg:static lg:translate-x-0 lg:pt-0",
          isOpen ? "visible translate-x-0" : "invisible -translate-x-full",
        )}
      >
        <div className="hidden h-14 items-center gap-2.5 px-5 lg:flex">
          <Package aria-hidden className="size-5 text-blue-400" />
          <span className="font-bold text-white">F&amp;P Dispatch</span>
        </div>
        <nav aria-label="Dispatch" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {ADMIN_SECTIONS.map(({ name, href, icon: Icon }) => {
            const current = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setIsOpen(false)}
                aria-current={current ? "page" : undefined}
                className={cn(item, current ? "bg-blue-700 text-white" : "hover:bg-slate-800 hover:text-white")}
              >
                <Icon aria-hidden className="size-4.5" />
                {name}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-0.5 border-t border-slate-800 p-3">
          <button type="button" onClick={() => setShowKeys(true)} className={cn(item, "hidden hover:bg-slate-800 lg:flex")}>
            <Keyboard aria-hidden className="size-4.5" /> Shortcuts
          </button>
          <Link href="/portal" className={cn(item, "hover:bg-slate-800")}>
            <Store aria-hidden className="size-4.5" /> Customer portal
          </Link>
          <div className="hidden px-3 py-2 lg:block">
            <UserButton showName appearance={{ elements: { userButtonOuterIdentifier: { color: "#e2e8f0" } } }} />
          </div>
        </div>
      </aside>
      {isOpen && <div aria-hidden className="fixed inset-0 z-10 bg-slate-950/50 lg:hidden" onClick={() => setIsOpen(false)} />}

      <Dialog open={showKeys} onOpenChange={setShowKeys}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogDescription>These work anywhere in dispatch, except while you are typing.</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr_auto_1fr]">
            {[...PAGE_KEYS, ...ADMIN_SECTIONS.map((s) => [`g ${s.key}`, `Go to ${s.name}`])].map(([keys, what]) => (
              <div key={keys} className="contents">
                <dt>
                  <Kbd>{keys}</Kbd>
                </dt>
                <dd className="text-slate-700">{what}</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  );
}
