import { UserButton } from '@clerk/nextjs';
import React from 'react';
import Link from 'next/link';

export default function CustomerPortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex flex-col min-h-screen bg-gray-100">
      <header className="bg-white shadow-md h-20 flex items-center justify-between px-8">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-semibold text-gray-700">
            F&P Customer Portal
          </h2>
          <Link href="/portal" className="text-sm font-medium text-blue-600 hover:underline">My Shipments</Link>
          <Link href="/portal/create" className="text-sm font-medium text-blue-600 hover:underline">New Shipment</Link>
        </div>
        <UserButton afterSignOutUrl="/" />
      </header>
      <main className="flex-1 p-8 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}