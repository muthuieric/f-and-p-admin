import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { Providers } from "@/components/Providers";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata: Metadata = {
  title: "F&P Courier",
  description: "Same-day parcel delivery across Nairobi, with live tracking",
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
  themeColor: "#ff5a1f",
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
          colorPrimary: '#14110f',
          colorText: '#14110f',
          borderRadius: '0.75rem',
          fontFamily: 'inherit',
        },
        elements: {
          formButtonPrimary: 'bg-brand hover:bg-brand-hover text-ink font-semibold shadow-none normal-case',
          footerActionLink: 'text-brand-strong hover:text-ink',
        },
      }}
    >
      <html lang="en" className={archivo.variable}>
        <body className="bg-ground font-sans text-ink antialiased">
          <Providers>
            <SiteChrome>{children}</SiteChrome>
          </Providers>
        </body>
      </html>
    </ClerkProvider>
  );
}