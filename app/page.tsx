import React from 'react';

export default function PublicHomePage() {
  return (
    <main className="flex flex-col items-center justify-center p-24">
      <div className="text-center">
        <h1 className="text-5xl font-bold text-gray-900 mb-4">
          Welcome to F&P Courier
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          The Heart of Secure Deliveries.
        </p>
        <div className="flex justify-center gap-4">
          <a
            href="/track"
            className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg shadow-md hover:bg-blue-700 transition"
          >
            Track Your Package
          </a>
          <a
            href="/sign-in"
            className="px-6 py-3 bg-gray-100 text-gray-800 font-semibold rounded-lg shadow-md hover:bg-gray-200 transition"
          >
            Client Portal Login
          </a>
        </div>
      </div>
    </main>
  );
}