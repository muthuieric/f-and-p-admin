import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Truck, Smartphone, Package, ArrowRight, Search, MapPin, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function PublicHomePage() {
  return (
    <div className="flex flex-col min-h-screen bg-white">
      
      {/* --- HERO SECTION --- */}
      <section className="relative bg-slate-900 text-white py-24 overflow-hidden">
        {/* Background decorative blob */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 opacity-20">
          <div className="absolute -top-24 -right-24 w-96 h-96 bg-blue-600 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 left-0 w-72 h-72 bg-purple-600 rounded-full blur-3xl"></div>
        </div>

        <div className="container mx-auto px-6 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 bg-blue-900/50 border border-blue-700/50 rounded-full px-4 py-1.5 mb-8">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
            </span>
            <span className="text-sm font-medium text-blue-100">Live Tracking Available</span>
          </div>

          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight mb-6 leading-tight">
            The Heart of <span className="text-blue-400">Secure Deliveries</span>
          </h1>
          <p className="text-xl text-slate-300 mb-10 max-w-2xl mx-auto leading-relaxed">
            We bridge the gap between Nairobi's online sellers and buyers. 
            Say goodbye to lost shipments and fraud with our premium, digitalized, and transparent delivery network.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Link href="/track">
              <Button size="lg" className="w-full sm:w-auto text-lg px-8 py-6 bg-blue-600 hover:bg-blue-700">
                <Search className="mr-2 h-5 w-5" />
                Track A Package
              </Button>
            </Link>
            <Link href="/sign-in">
              <Button size="lg" variant="secondary" className="w-full sm:w-auto text-lg px-8 py-6">
                Client Portal
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* --- FEATURES SECTION --- */}
      <section className="py-20 bg-slate-50">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Why F&P Courier?</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              The Nairobi market has changed. 50% of shipments face issues. We built F&P to solve that with technology and trust.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <Card className="border-none shadow-lg">
              <CardContent className="pt-6 text-center">
                <div className="inline-flex p-3 rounded-lg bg-blue-100 text-blue-600 mb-4">
                  <ShieldCheck className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">100% Secure & Insured</h3>
                <p className="text-slate-500">
                  We prioritize security above all. From pickup to the final "OK" scan, your goods are tracked, insured, and handled by vetted professionals.
                </p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg">
              <CardContent className="pt-6 text-center">
                <div className="inline-flex p-3 rounded-lg bg-green-100 text-green-600 mb-4">
                  <Smartphone className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">Real-Time Digital Tracking</h3>
                <p className="text-slate-500">
                  Stop guessing. Our system provides live updates at every checkpoint. Both sellers and buyers can see exactly where the package is.
                </p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg">
              <CardContent className="pt-6 text-center">
                <div className="inline-flex p-3 rounded-lg bg-purple-100 text-purple-600 mb-4">
                  <Truck className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">Optimized City Routes</h3>
                <p className="text-slate-500">
                  From Jogoo Road to Westlands, our fleet covers key Nairobi zones daily with precision routing to ensure same-day speed.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* --- HOW IT WORKS SECTION (THE 4 SCANS) --- */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Our 4-Point Security Process</h2>
            <p className="text-slate-600">Every package goes through four mandatory scans to ensure total accountability.</p>
          </div>

          <div className="relative">
            {/* Connecting Line (Desktop) */}
            <div className="hidden md:block absolute top-1/2 left-0 w-full h-0.5 bg-slate-200 -z-10 -translate-y-1/2"></div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              {/* Step 1 */}
              <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm text-center relative">
                <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4 border-4 border-white">1</div>
                <h3 className="font-bold text-lg mb-2">PU (Pickup)</h3>
                <p className="text-sm text-slate-500">Collection scan from the shop owner. Tracking goes live immediately.</p>
              </div>

              {/* Step 2 */}
              <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm text-center relative">
                <div className="w-12 h-12 bg-indigo-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4 border-4 border-white">2</div>
                <h3 className="font-bold text-lg mb-2">WS (Warehouse)</h3>
                <p className="text-sm text-slate-500">Sorted at our facility and assigned to the correct route vehicle.</p>
              </div>

              {/* Step 3 */}
              <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm text-center relative">
                <div className="w-12 h-12 bg-purple-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4 border-4 border-white">3</div>
                <h3 className="font-bold text-lg mb-2">LV (Load Vehicle)</h3>
                <p className="text-sm text-slate-500">Package is loaded onto the van or bike for final delivery.</p>
              </div>

              {/* Step 4 */}
              <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm text-center relative">
                <div className="w-12 h-12 bg-green-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4 border-4 border-white">4</div>
                <h3 className="font-bold text-lg mb-2">OK (Delivered)</h3>
                <p className="text-sm text-slate-500">Successful handover with digital signature proof sent to the seller.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- CTA SECTION --- */}
      <section className="py-24 bg-slate-900 text-white text-center">
        <div className="container mx-auto px-6">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">Ready to secure your deliveries?</h2>
          <p className="text-xl text-slate-300 mb-10 max-w-xl mx-auto">
            Join hundreds of Nairobi shop owners who trust F&P Courier for peace of mind.
          </p>
          <Link href="/sign-up">
            <Button size="lg" className="bg-white text-slate-900 hover:bg-slate-100 text-lg px-10 py-6 font-bold">
              Create a Business Account
            </Button>
          </Link>
        </div>
      </section>

      {/* --- FOOTER --- */}
      <footer className="bg-slate-950 text-slate-400 py-12 border-t border-slate-800">
        <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center">
          <div className="mb-4 md:mb-0">
            <span className="text-2xl font-bold text-white">F&P Courier</span>
            <p className="text-sm mt-2">© 2025 All rights reserved.</p>
          </div>
          <div className="flex gap-6 text-sm">
            <Link href="#" className="hover:text-white">Privacy Policy</Link>
            <Link href="#" className="hover:text-white">Terms of Service</Link>
            <Link href="#" className="hover:text-white">Contact Support</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}