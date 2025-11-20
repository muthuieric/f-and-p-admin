import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import 'leaflet/dist/leaflet.css';
// Import the Navigation component
import { Navigation } from "@/components/layout/Navigation"; 

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "F&P Courier",
  description: "Premium Logistics and Tracking",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className={`${inter.className} antialiased bg-slate-50 text-slate-900`}>
          {/* 1. Navigation is placed at the top level.
             2. It has 'fixed' positioning in its CSS, so it floats on top.
          */}
          <Navigation />
          
          {/* 3. pt-16 adds padding to the top so content isn't hidden behind the Navbar 
             4. min-h-screen ensures the background covers the whole page
          */}
          <main className="pt-16 min-h-screen flex flex-col">
            {children}
          </main>
        </body>
      </html>
    </ClerkProvider>
  );
}