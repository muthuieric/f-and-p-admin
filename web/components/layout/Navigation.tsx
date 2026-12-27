"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, SignUpButton, SignedIn, SignedOut, useUser, UserButton } from "@clerk/nextjs";
import { Menu, X, Package, LayoutDashboard, Store } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Navigation = () => {
  const { user } = useUser();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const role = user?.publicMetadata?.role as string | null;

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);
  const closeMenu = () => setIsMenuOpen(false);

  return (
    <nav className="bg-white border-b border-slate-200 shadow-sm fixed top-0 left-0 right-0 z-50 h-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full">
        <div className="flex justify-between h-full items-center">
          {/* Logo */}
          <Link href="/" onClick={closeMenu} className="flex items-center gap-2 group">
            <div className="p-1.5 bg-blue-700 rounded-lg group-hover:bg-blue-700 transition-colors">
              <Package className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold text-slate-900">F&P Courier</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-4">
            <Link 
              href="/" 
              className={`text-sm font-medium transition-colors ${pathname === "/" ? "text-blue-700" : "text-slate-600 hover:text-blue-700"}`}
            >
              Home
            </Link>
            <Link 
              href="/track" 
              className={`text-sm font-medium transition-colors ${pathname === "/track" ? "text-blue-700" : "text-slate-600 hover:text-blue-700"}`}
            >
              Track
            </Link>

            <SignedOut>
              <div className="flex items-center gap-2">
                <SignInButton mode="modal">
                  <Button variant="ghost" className="text-slate-700 hover:text-blue-700">Sign In</Button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <Button className="bg-blue-700 hover:bg-blue-700 text-white">Sign Up</Button>
                </SignUpButton>
              </div>
            </SignedOut>
            
            <SignedIn>
              <div className="flex items-center gap-4">
                {role === 'admin' && (
                  <Button asChild variant="outline" size="sm" className="border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100">
                      <Link href="/dashboard"><LayoutDashboard className="h-4 w-4" /> Admin Dashboard</Link>
                    </Button>
                )}
                
                {!role && (
                  <Button asChild variant="outline" size="sm" className="border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100">
                      <Link href="/portal"><Store className="h-4 w-4" /> My Portal</Link>
                    </Button>
                )}
                
                {/* User Button Added Here */}
                <UserButton />
              </div>
            </SignedIn>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="md:hidden flex items-center gap-3">
            <SignedIn>
              <UserButton />
            </SignedIn>
            <button type="button" onClick={toggleMenu} aria-expanded={isMenuOpen} aria-label={isMenuOpen ? "Close menu" : "Open menu"} className="p-2 text-slate-600 hover:bg-slate-100 rounded-md">
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {isMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white absolute w-full left-0 top-16 shadow-lg">
          <div className="px-4 pt-2 pb-4 space-y-2">
            <Link href="/" onClick={closeMenu} className="block px-3 py-2 rounded-md text-base font-medium text-slate-700 hover:bg-slate-50">
              Home
            </Link>
            <Link href="/track" onClick={closeMenu} className="block px-3 py-2 rounded-md text-base font-medium text-slate-700 hover:bg-slate-50">
              Track Package
            </Link>

            <SignedOut>
              <div className="pt-4 flex flex-col gap-2">
                <SignInButton mode="modal"><Button variant="outline" className="w-full justify-start">Sign In</Button></SignInButton>
                <SignUpButton mode="modal"><Button className="w-full bg-blue-700 justify-start text-white">Sign Up</Button></SignUpButton>
              </div>
            </SignedOut>

            <SignedIn>
              <div className="pt-4 border-t border-slate-100 space-y-2">
                 {role === 'admin' && (
                    <Link href="/dashboard" onClick={closeMenu} className="block px-3 py-2 rounded-md text-base font-medium text-blue-700 bg-blue-50">
                      Admin Dashboard
                    </Link>
                 )}
                 {!role && (
                    <Link href="/portal" onClick={closeMenu} className="block px-3 py-2 rounded-md text-base font-medium text-blue-700 bg-blue-50">
                      My Portal
                    </Link>
                 )}
              </div>
            </SignedIn>
          </div>
        </div>
      )}
    </nav>
  );
};