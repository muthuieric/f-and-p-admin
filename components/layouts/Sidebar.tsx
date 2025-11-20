"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { 
  Home, Package, Truck, User, Map, ShieldCheck, 
  Menu, X, Store
} from "lucide-react";
import { cn } from "@/lib/utils"; // Assumes shadcn utils

export function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const navItems = [
    { name: "Dashboard", href: "/dashboard", icon: Home },
    { name: "Shipments", href: "/shipments", icon: Package },
    { name: "Drivers", href: "/drivers", icon: User },
    { name: "Vehicles", href: "/vehicles", icon: Truck },
    { name: "Live Map", href: "/live-map", icon: Map },
    { name: "Users", href: "/user-management", icon: ShieldCheck },
  ];

  const isActive = (path: string) => pathname.startsWith(path);

  return (
    <>
      {/* Mobile Header Trigger */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 z-50">
        <span className="font-bold text-lg text-slate-800">F&P Admin</span>
        <div className="flex items-center gap-4">
          <UserButton />
          <button onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {/* Sidebar Container */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:h-screen",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="h-full flex flex-col">
          {/* Logo Header */}
          <div className="h-16 flex items-center px-6 border-b border-slate-100 hidden lg:flex">
            <span className="text-xl font-bold text-slate-900">F&P Courier</span>
          </div>

          {/* Nav Items */}
          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto mt-16 lg:mt-0">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                  isActive(item.href) 
                    ? "bg-blue-50 text-blue-600" 
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <item.icon className="w-5 h-5" />
                {item.name}
              </Link>
            ))}
          </nav>

          {/* Footer Links */}
          <div className="p-4 border-t border-slate-100 space-y-1">
            <Link 
              href="/portal" 
              className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Store className="w-5 h-5" /> Customer Portal
            </Link>
            <div className="hidden lg:flex items-center gap-3 px-4 py-2.5">
               <UserButton showName />
            </div>
          </div>
        </div>
      </aside>
      
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-30 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
}