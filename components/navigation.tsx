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
import { Menu, X } from "lucide-react";

export const Navigation = () => {
  const { user } = useUser();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  const role = user?.publicMetadata?.role as string | null;

  if (pathname.startsWith('/admin')) {
    return null;
  }

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);
  const closeMenu = () => setIsMenuOpen(false);

  return (
    <nav className="bg-white border-b border-gray-200 fixed top-0 left-0 right-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo */}
          <div className="flex-shrink-0">
            <h1 className="text-xl font-bold text-gray-800">
              <Link href="/" onClick={closeMenu}>F&P Courier</Link>
            </h1>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-4">
            <Link href="/" className="text-sm font-medium text-gray-600 hover:text-gray-900">Home</Link>
            <Link href="/track" className="text-sm font-medium text-gray-600 hover:text-gray-900">Track</Link>

            <SignedOut>
              <SignInButton>
                <button className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-blue-600">
                  Sign In
                </button>
              </SignInButton>
              <SignUpButton>
                <button className="px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">
                  Sign Up
                </button>
              </SignUpButton>
            </SignedOut>
            
            <SignedIn>
              <Link href="/user-profile" className="text-sm font-medium text-gray-600 hover:text-gray-900">My Profile</Link>
              
              {role === 'admin' && (
                <Link href="/dashboard">
                  <button className="px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">
                    Admin Dashboard
                  </button>
                </Link>
              )}
              
              {!role && (
                <Link href="/portal">
                  <button className="px-3 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700">
                    My Portal
                  </button>
                </Link>
              )}
              
              <SignOutButton />
            </SignedIn>
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <button
              onClick={toggleMenu}
              className="p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              aria-label="Toggle menu"
            >
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {isMenuOpen && (
          <div className="md:hidden border-t border-gray-200 py-4">
            <div className="flex flex-col space-y-3">
              <Link 
                href="/" 
                className="px-3 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-md"
                onClick={closeMenu}
              >
                Home
              </Link>
              <Link 
                href="/track" 
                className="px-3 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-md"
                onClick={closeMenu}
              >
                Track
              </Link>

              <SignedOut>
                <SignInButton>
                  <button 
                    className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-blue-600 text-left"
                    onClick={closeMenu}
                  >
                    Sign In
                  </button>
                </SignInButton>
                <SignUpButton>
                  <button 
                    className="px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                    onClick={closeMenu}
                  >
                    Sign Up
                  </button>
                </SignUpButton>
              </SignedOut>
              
              <SignedIn>
                <Link 
                  href="/user-profile" 
                  className="px-3 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-md"
                  onClick={closeMenu}
                >
                  My Profile
                </Link>
                
                {role === 'admin' && (
                  <Link href="/dashboard" onClick={closeMenu}>
                    <button className="w-full px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 text-left">
                      Admin Dashboard
                    </button>
                  </Link>
                )}
                
                {!role && (
                  <Link href="/portal" onClick={closeMenu}>
                    <button className="w-full px-3 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 text-left">
                      My Portal
                    </button>
                  </Link>
                )}
                
                <div onClick={closeMenu}>
                  <SignOutButton>
                    <button className="w-full px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-md text-left">
                      Sign Out
                    </button>
                  </SignOutButton>
                </div>
              </SignedIn>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};