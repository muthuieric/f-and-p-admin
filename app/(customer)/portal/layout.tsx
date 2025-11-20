"use client"; // <--- Add this line at the very top

import { UserButton } from '@clerk/nextjs';
import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Package, Plus } from 'lucide-react';

export default function CustomerPortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const toggleMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);
  const closeMenu = () => setIsMobileMenuOpen(false);

  const isActive = (path: string) => pathname === path;

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <header className="bg-white shadow-md border-b border-slate-200 sticky top-0 z-30">
        <div className="h-16 sm:h-20 flex items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Logo and Title */}
          <div className="flex items-center gap-3 sm:gap-4">
            {/* <div className="p-1.5 sm:p-2 bg-blue-600 rounded-lg">
              <Package className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
            </div> */}
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Portal
            </h2>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6">
            <Link 
              href="/portal" 
              className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                isActive('/portal') 
                  ? 'text-blue-600' 
                  : 'text-slate-600 hover:text-blue-600'
              }`}
            >
              <Package className="h-4 w-4" />
              My Shipments
            </Link>
            <Link 
              href="/portal/create" 
              className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                isActive('/portal/create') 
                  ? 'text-blue-600' 
                  : 'text-slate-600 hover:text-blue-600'
              }`}
            >
              <Plus className="h-4 w-4" />
              New Shipment
            </Link>
            <div className="ml-4">
              <UserButton afterSignOutUrl="/" />
            </div>
          </nav>

          {/* Mobile Menu Button and User Button */}
          <div className="flex items-center gap-3 md:hidden">
            <UserButton afterSignOutUrl="/" />
            <button
              onClick={toggleMenu}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white">
            <nav className="flex flex-col py-3 px-4">
              <Link 
                href="/portal" 
                onClick={closeMenu}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  isActive('/portal')
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Package className="h-5 w-5" />
                My Shipments
              </Link>
              <Link 
                href="/portal/create" 
                onClick={closeMenu}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  isActive('/portal/create')
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Plus className="h-5 w-5" />
                New Shipment
              </Link>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}