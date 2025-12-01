import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import 'leaflet/dist/leaflet.css';
import { Navigation } from "@/components/layout/Navigation"; // Correct Import

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "F&P Courier",
  description: "Premium Logistics and Tracking",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "F&P Courier",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: '#2563eb',
          borderRadius: '0.5rem',
        },
        elements: {
          formButtonPrimary: 'bg-blue-600 hover:bg-blue-700 text-white shadow-none normal-case',
          footerActionLink: 'text-blue-600 hover:text-blue-700',
        }
      }}
    >
      <html lang="en">
        <body className={`${inter.className} antialiased bg-slate-50 text-slate-900`}>
          <Navigation />
          {/* Main content with padding for the fixed navbar */}
          <main className="pt-16 min-h-screen flex flex-col">
            {children}
          </main>
        </body>
      </html>
    </ClerkProvider>
  );
}