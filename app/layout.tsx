import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Inter } from "next/font/google";
import { Sidebar } from "@/components/sidebar"; 
import 'leaflet/dist/leaflet.css';


const inter = Inter({ subsets: ["latin"] });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});


export const metadata: Metadata = {
  title: "F&P Courier Admin",
  description: "Admin dashboard for F&P Courier Service Provider",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
     <body className={`${inter.className} bg-gray-100`}>
        <div className="flex h-screen">
          
          <Sidebar /> {/* Use the new Sidebar component */}

          {/* Main Content Area */}
          <div className="flex-1 flex flex-col">
            <header className="bg-white shadow-md h-20 flex items-center px-8">
              <h2 className="text-xl font-semibold text-gray-700">Welcome, Admin!</h2>
            </header>
            <main className="flex-1 p-8 overflow-y-auto">
              {children}
            </main>
          </div>
        </div>
      </body>
    
    </html>
  );
}


