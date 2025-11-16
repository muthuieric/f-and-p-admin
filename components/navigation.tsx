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

export const Navigation = () => {
  const { user } = useUser();
  const pathname = usePathname();
  
  // Check the user's role from their public metadata
  const role = user?.publicMetadata?.role as string | null;

  // This rule hides the public nav bar when the user is inside the /admin area
  if (pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <nav className="bg-white border-b border-gray-200 fixed top-0 left-0 right-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex-shrink-0">
            <h1 className="text-xl font-bold text-gray-800">
              <Link href="/">F&P Courier</Link>
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/" className="text-sm font-medium text-gray-600 hover:text-gray-900">Home</Link>
            <Link href="/track" className="text-sm font-medium text-gray-600 hover:text-gray-900">Track</Link>
            {/* <Link href="/sign-in" className="text-sm font-medium text-gray-600 hover:text-gray-900">Portal</Link> */}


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
              
              {/* --- THIS IS THE FIX --- */}
              {/* Show the correct portal link based on the user's role */}
              
              {/* 1. If they are an ADMIN, show Admin Dashboard button */}
              {role === 'admin' && (
                <Link href="/dashboard">
                  <button className="px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">
                    Admin Dashboard
                  </button>
                </Link>
              )}
              
              {/* 2. If they are a CUSTOMER (no role), show My Portal button */}
              {!role && (
                <Link href="/portal">
                  <button className="px-3 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700">
                    My Portal
                  </button>
                </Link>
              )}
              
              {/* 3. If they are a DRIVER, show no extra button (they use the mobile app) */}
              
              <SignOutButton />
            </SignedIn>
          </div>
        </div>
      </div>
    </nav>
  );
};