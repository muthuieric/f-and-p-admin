"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ADMIN_SECTIONS } from "./admin-nav";
import { Navigation } from "./Navigation";

/** Public pages get the site header; the dispatch console brings its own layout. */
export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (ADMIN_SECTIONS.some((s) => pathname === s.href || pathname.startsWith(`${s.href}/`))) return children;
  const Content = pathname.startsWith("/portal") ? "div" : "main"; // the portal has its own <main>
  return (
    <>
      <Navigation />
      <Content id="content" className="flex min-h-screen flex-col pt-16">
        {children}
      </Content>
    </>
  );
}
