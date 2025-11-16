import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import 'leaflet/dist/leaflet.css';
import { Navigation } from "@/components/navigation"; // Import the public navigation

const inter = Inter({ subsets: ["latin"] });

// --- THIS IS THE FIX ---
// Changed the colon (:) to an equals sign (=)
export const metadata: Metadata = {
  title: "F&P Courier",
  description: "F&P Courier Service Provider",
};
// -----------------------

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className={`${inter.className} antialiased`}>
          {/* This is the public navigation bar */}
          <Navigation />
          <main className="pt-16">
            {/* All pages (public or admin) will be rendered here */}
            {children}
          </main>
        </body>
      </html>
    </ClerkProvider>
  );
}