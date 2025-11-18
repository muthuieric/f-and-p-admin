"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Home, Package, Truck, User, Route, Map, ShieldCheck, UserCircle, Store, Menu, X } from "lucide-react";

function NavLink({ 
  href, 
  icon: Icon, 
  children, 
  onClick 
}: { 
  href: string; 
  icon: React.ElementType; 
  children: React.ReactNode;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const isActive = href === "/dashboard" ? pathname === href : pathname.startsWith(href);

  const activeClasses = "bg-gray-700 text-white";
  const inactiveClasses = "text-gray-300 hover:bg-gray-700 hover:text-white";

  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex items-center px-4 py-2 rounded-lg transition-colors duration-200 ${isActive ? activeClasses : inactiveClasses}`}
    >
      <Icon className="w-5 h-5 mr-3" />
      <span className="font-medium">{children}</span>
    </Link>
  );
}

export function Sidebar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);
  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={toggleMobileMenu}
        className="lg:hidden fixed top-20 left-4 z-50 p-2 bg-gray-800 text-white rounded-lg shadow-lg hover:bg-gray-700"
        aria-label="Toggle menu"
      >
        {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black bg-opacity-50 z-30"
          onClick={closeMobileMenu}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-40
          w-64 bg-gray-800 text-white flex flex-col
          transform transition-transform duration-300 ease-in-out
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="flex items-center justify-center h-16 lg:h-20 border-b border-gray-700">
          <h1 className="text-xl lg:text-2xl font-bold">F&P Admin</h1>
        </div>
        
        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          <NavLink href="/dashboard" icon={Home} onClick={closeMobileMenu}>Dashboard</NavLink>
          <NavLink href="/shipments" icon={Package} onClick={closeMobileMenu}>Shipments</NavLink>
          <NavLink href="/drivers" icon={User} onClick={closeMobileMenu}>Drivers</NavLink>
          <NavLink href="/vehicles" icon={Truck} onClick={closeMobileMenu}>Vehicles</NavLink>
          <NavLink href="/routes" icon={Route} onClick={closeMobileMenu}>Routes</NavLink>
          <NavLink href="/live-map" icon={Map} onClick={closeMobileMenu}>Live Map</NavLink>
          <NavLink href="/user-management" icon={ShieldCheck} onClick={closeMobileMenu}>User Management</NavLink>
          <NavLink href="/portal" icon={Store} onClick={closeMobileMenu}>Customer Portal</NavLink>
        </nav>
        
        <div className="p-4 border-t border-gray-700">
          <NavLink href="/user-profile" icon={UserCircle} onClick={closeMobileMenu}>My Profile</NavLink>
        </div>
      </aside>
    </>
  );
}