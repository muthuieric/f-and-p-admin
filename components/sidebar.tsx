"use client"; // This is a client component because it uses navigation hooks

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Package, Truck, User, Route } from "lucide-react";

// NavLink Component with active state styling
function NavLink({ href, icon: Icon, children }: { href: string; icon: React.ElementType; children: React.ReactNode }) {
  const pathname = usePathname();
  const isActive = pathname === href;

  const activeClasses = "bg-gray-700 text-white";
  const inactiveClasses = "text-gray-300 hover:bg-gray-700 hover:text-white";

  return (
    <Link
      href={href}
      className={`flex items-center px-4 py-2 rounded-lg transition-colors duration-200 ${isActive ? activeClasses : inactiveClasses}`}
    >
      <Icon className="w-5 h-5 mr-3" />
      <span className="font-medium">{children}</span>
    </Link>
  );
}

// The main Sidebar component
export function Sidebar() {
  return (
    <aside className="w-64 bg-gray-800 text-white flex flex-col">
      <div className="flex items-center justify-center h-20 border-b border-gray-700">
        <h1 className="text-2xl font-bold">F&P Admin</h1>
      </div>
      <nav className="flex-1 px-4 py-6 space-y-2">
        <NavLink href="/" icon={Home}>Dashboard</NavLink>
        <NavLink href="/shipments" icon={Package}>Shipments</NavLink>
        <NavLink href="/drivers" icon={User}>Drivers</NavLink>
        <NavLink href="/routes" icon={Route}>Routes</NavLink>
        <NavLink href="/vehicles" icon={Truck}>Vehicles</NavLink>
      </nav>
      <div className="p-4 border-t border-gray-700">
        <p className="text-sm text-gray-400">© 2025 F&P Courier</p>
      </div>
    </aside>
  );
}
