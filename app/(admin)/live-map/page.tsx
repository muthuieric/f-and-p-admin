"use client";

import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';

const LiveMapClient = dynamic(() => import('@/components/features/LiveMap'), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-slate-100 rounded-xl">
      <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
    </div>
  ),
});

export default function LiveMapPage() {
  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col">
      <h1 className="text-2xl font-bold text-slate-900 mb-4">Live Fleet Tracking</h1>
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 p-1">
        <LiveMapClient />
      </div>
    </div>
  );
}