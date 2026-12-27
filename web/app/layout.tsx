import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { Providers } from "@/components/Providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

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
  themeColor: "#1d4ed8",
  width: "device-width",
  initialScale: 1,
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
          colorPrimary: '#1d4ed8',
          borderRadius: '0.5rem',
        },
        elements: {
          formButtonPrimary: 'bg-blue-700 hover:bg-blue-800 text-white shadow-none normal-case',
          footerActionLink: 'text-blue-700 hover:text-blue-800',
        }
      }}
    >
      <html lang="en" className={inter.variable}>
        <body className="bg-slate-50 font-sans text-slate-900 antialiased">
          <Providers>
            <SiteChrome>{children}</SiteChrome>
          </Providers>
        </body>
      </html>
    </ClerkProvider>
  );
}