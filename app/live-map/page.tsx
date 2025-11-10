"use client";

import dynamic from 'next/dynamic';
import React from 'react';

// This is a common pattern for libraries that don't support SSR.
// We are dynamically importing our LiveMap component and disabling server-side rendering for it.
// --- THIS IS THE FIX ---
const LiveMapClient = dynamic(() => import('@/components/live-map'), {
  ssr: false,
});

export default function LiveMapPage() {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Driver Live Map</h2>
        <p className="text-gray-500">
          Real-time location of all active drivers.
        </p>
      </div>
      <div className="h-[70vh] w-full">
        {/* This component will now render on the client-side */}
        <LiveMapClient />
      </div>
    </div>
  );
}