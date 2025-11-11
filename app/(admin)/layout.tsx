import { Sidebar } from "@/components/sidebar";
import { UserButton } from '@clerk/nextjs';
import React from 'react';

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <header className="bg-white shadow-md h-20 flex items-center justify-between px-8">
          <h2 className="text-xl font-semibold text-gray-700">Admin Dashboard</h2>
          <UserButton afterSignOutUrl="/" />
        </header>
        <main className="flex-1 p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}