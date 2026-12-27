"use client";

import { Suspense } from "react";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Package, Plus, LayoutDashboard } from 'lucide-react';

export default function CustomerPortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();

  const navItems = [
    { label: "My Shipments", href: "/portal", icon: Package },
    { label: "New Shipment", href: "/portal/create", icon: Plus },
  ];

  return (
    <div className="flex flex-1 flex-col bg-slate-50 pb-20 md:pb-0">
      {/* --- HEADER (Desktop & Mobile) --- */}
      <header className="bg-white shadow-sm border-b border-slate-200 sticky top-16 z-20 h-14">
        <div className="h-full flex items-center justify-between px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          
          {/* Simple Portal Header */}
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-700 rounded-lg">
              <LayoutDashboard className="h-5 w-5 text-white" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Portal</h2>
          </div>

          {/* Desktop Navigation Links (Hidden on Mobile) */}
          <nav className="hidden md:flex items-center gap-2">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link 
                  key={item.href} 
                  href={item.href}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive 
                      ? 'bg-blue-50 text-blue-700' 
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <item.icon className={`h-4 w-4 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* --- MAIN CONTENT --- */}
      <main id="content" className="flex-1 w-full max-w-7xl mx-auto">
        <Suspense>{children}</Suspense>
      </main>

      {/* --- MOBILE BOTTOM NAVIGATION BAR --- */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-50">
        <div className="flex justify-around items-center h-16">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${
                  isActive ? 'text-blue-700' : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <item.icon className={`h-6 w-6 ${isActive ? 'fill-current/10' : ''}`} />
                <span className="text-xs font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}