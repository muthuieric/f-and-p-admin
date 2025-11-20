"use client";

import {
  SignInButton,
  SignOutButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  useUser,
} from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, Package, LayoutDashboard, Store, User as UserIcon, LogOut } from "lucide-react";

export const Navigation = () => {
  const { user } = useUser();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  const role = user?.publicMetadata?.role as string | null;

  // if (pathname.startsWith('/admin') || pathname.startsWith('/dashboard') || pathname.startsWith('/portal')) {
  //   return null;
  // }

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);
  const closeMenu = () => setIsMenuOpen(false);

  return (
    <nav className="bg-white border-b border-slate-200 shadow-sm fixed top-0 left-0 right-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo */}
          <Link href="/" onClick={closeMenu} className="flex items-center gap-2 sm:gap-3 group">
            <div className="p-1.5 sm:p-2 bg-blue-600 rounded-lg group-hover:bg-blue-700 transition-colors">
              <Package className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              F&P Courier
            </h1>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-2">
            <Link href="/" className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors">
              Home
            </Link>
            <Link href="/track" className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors">
              Track
            </Link>

            <SignedOut>
              <div className="ml-2 flex items-center gap-2">
                <SignInButton>
                  <button className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors">
                    Sign In
                  </button>
                </SignInButton>
                <SignUpButton>
                  <button className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm hover:shadow-md transition-all">
                    Sign Up
                  </button>
                </SignUpButton>
              </div>
            </SignedOut>
            
            <SignedIn>
              <div className="ml-2 flex items-center gap-2">
                <Link href="/user-profile" className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors flex items-center gap-2">
                  <UserIcon className="h-4 w-4" />
                  My Profile
                </Link>
                
                {role === 'admin' && (
                  <Link href="/dashboard">
                    <button className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm hover:shadow-md transition-all flex items-center gap-2">
                      <LayoutDashboard className="h-4 w-4" />
                      Admin Dashboard
                    </button>
                  </Link>
                )}
                
                {!role && (
                  <Link href="/portal">
                    <button className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm hover:shadow-md transition-all flex items-center gap-2">
                      <Store className="h-4 w-4" />
                      My Portal
                    </button>
                  </Link>
                )}
                
                <SignOutButton>
                  <button className="px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-2">
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </SignOutButton>
              </div>
            </SignedIn>
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <button
              onClick={toggleMenu}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              aria-label="Toggle menu"
            >
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {isMenuOpen && (
          <div className="md:hidden border-t border-slate-200 py-4 bg-white">
            <div className="flex flex-col space-y-2">
              <Link 
                href="/" 
                className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors"
                onClick={closeMenu}
              >
                Home
              </Link>
              <Link 
                href="/track" 
                className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors"
                onClick={closeMenu}
              >
                Track Package
              </Link>

              <SignedOut>
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <SignInButton>
                    <button 
                      className="w-full px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors text-left"
                      onClick={closeMenu}
                    >
                      Sign In
                    </button>
                  </SignInButton>
                  <SignUpButton>
                    <button 
                      className="w-full px-3 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm transition-all"
                      onClick={closeMenu}
                    >
                      Sign Up
                    </button>
                  </SignUpButton>
                </div>
              </SignedOut>
              
              <SignedIn>
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <Link 
                    href="/user-profile" 
                    className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors flex items-center gap-2"
                    onClick={closeMenu}
                  >
                    <UserIcon className="h-4 w-4" />
                    My Profile
                  </Link>
                  
                  {role === 'admin' && (
                    <Link href="/dashboard" onClick={closeMenu}>
                      <button className="w-full px-3 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm transition-all text-left flex items-center gap-2">
                        <LayoutDashboard className="h-4 w-4" />
                        Admin Dashboard
                      </button>
                    </Link>
                  )}
                  
                  {!role && (
                    <Link href="/portal" onClick={closeMenu}>
                      <button className="w-full px-3 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm transition-all text-left flex items-center gap-2">
                        <Store className="h-4 w-4" />
                        My Portal
                      </button>
                    </Link>
                  )}
                  
                  <div onClick={closeMenu}>
                    <SignOutButton>
                      <button className="w-full px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors text-left flex items-center gap-2">
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </SignOutButton>
                  </div>
                </div>
              </SignedIn>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};