"use client";

import { SignInButton, SignUpButton, SignedIn, SignedOut, UserButton, useUser } from "@clerk/nextjs";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/track", label: "Track a parcel" },
];

export function Navigation() {
  const { user } = useUser();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const role = user?.publicMetadata?.role;
  const close = () => setOpen(false);
  // Drivers work in the app, so they have no page of their own here
  const home = role === "admin" ? { href: "/dashboard", label: "Dispatch" } : role === "driver" ? null : { href: "/portal", label: "My shipments" };
  const onBrand = pathname === "/";

  return (
    <header className={cn("fixed inset-x-0 top-0 z-50 h-16 text-ink", onBrand ? "bg-brand" : "border-b border-stone-200 bg-white")}>
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" onClick={close} aria-label="F&P Courier, home">
          <Logo onBrand={onBrand} />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className="rounded-lg px-3 py-2 text-sm font-semibold underline-offset-8 hover:underline aria-[current=page]:underline aria-[current=page]:decoration-2">
              {label}
            </Link>
          ))}
          <SignedOut>
            <SignInButton mode="modal"><Button variant="ghost" className="hover:bg-ink/10">Sign in</Button></SignInButton>
            <SignUpButton mode="modal"><Button className="ml-2 bg-ink text-white hover:bg-ink-raised">Create account</Button></SignUpButton>
          </SignedOut>
          <SignedIn>
            {home && <Button asChild className="ml-2 mr-3 bg-ink text-white hover:bg-ink-raised"><Link href={home.href}>{home.label}</Link></Button>}
            <UserButton />
          </SignedIn>
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          <SignedIn><UserButton /></SignedIn>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-menu" aria-label={open ? "Close menu" : "Open menu"} className="-mr-2 grid size-11 place-items-center rounded-lg transition-colors hover:bg-ink/10">
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="site-menu" aria-label="Main" className="absolute inset-x-0 top-16 space-y-1 border-t border-stone-200 bg-white p-4 shadow-xl md:hidden">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} onClick={close} aria-current={pathname === href ? "page" : undefined} className="block rounded-lg px-3 py-3 font-semibold transition-colors hover:bg-ground/60 aria-[current=page]:bg-ground">
              {label}
            </Link>
          ))}
          <SignedOut>
            <div className="grid grid-cols-2 gap-2 pt-3">
              <SignInButton mode="modal"><Button size="lg" variant="outline">Sign in</Button></SignInButton>
              <SignUpButton mode="modal"><Button size="lg">Create account</Button></SignUpButton>
            </div>
          </SignedOut>
          <SignedIn>
            {home && <Button asChild size="lg" className="mt-3 w-full"><Link href={home.href} onClick={close}>{home.label}</Link></Button>}
          </SignedIn>
        </nav>
      )}
    </header>
  );
}
