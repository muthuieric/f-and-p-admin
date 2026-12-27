import Link from 'next/link';
import { 
  ShieldCheck, Truck, Smartphone, Search, ArrowRight, 
  MapPin, Phone, Mail, Star, HelpCircle 
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ContactForm } from '@/components/features/ContactForm';

export default function PublicHomePage() {
  return (
    <div className="flex flex-col min-h-screen bg-white">
      
      {/* --- HERO SECTION --- */}
      <section className="relative bg-slate-900 text-white py-16 sm:py-20 md:py-24 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 opacity-20">
          <div className="absolute -top-24 -right-24 w-64 sm:w-80 md:w-96 h-64 sm:h-80 md:h-96 bg-blue-700 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 left-0 w-48 sm:w-60 md:w-72 h-48 sm:h-60 md:h-72 bg-purple-600 rounded-full blur-3xl"></div>
        </div>

        <div className="container mx-auto px-4 sm:px-6 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 bg-blue-900/50 border border-blue-700/50 rounded-full px-3 sm:px-4 py-1.5 mb-6 sm:mb-8">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
            </span>
            <span className="text-xs sm:text-sm font-medium text-blue-100">Live Tracking Available</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight mb-4 sm:mb-6 leading-tight px-4">
            The Heart of <span className="text-blue-400">Secure Deliveries</span>
          </h1>
          <p className="text-base sm:text-lg md:text-xl text-slate-300 mb-8 sm:mb-10 max-w-2xl mx-auto leading-relaxed px-4">
            We bridge the gap between Nairobi&apos;s online sellers and buyers. 
            Say goodbye to lost shipments and fraud with our premium, digitalized delivery network.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 px-4">
            <Link href="/track" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto text-base sm:text-lg px-6 sm:px-8 py-6 bg-blue-700 hover:bg-blue-800">
                <Search className="mr-2 h-5 w-5" />
                Track A Package
              </Button>
            </Link>
            <Link href="/sign-in" className="w-full sm:w-auto">
              <Button size="lg" variant="secondary" className="w-full sm:w-auto text-base sm:text-lg px-6 sm:px-8 py-6">
                Client Portal
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* --- FEATURES SECTION --- */}
      <section className="py-16 bg-slate-50">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Why F&P Courier?</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              The Nairobi market has changed. We built F&P to solve delivery trust issues with technology.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="border-none shadow-md">
              <CardContent className="pt-6 text-center px-6 pb-8">
                <div className="inline-flex p-3 rounded-lg bg-blue-100 text-blue-700 mb-4">
                  <ShieldCheck className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">100% Secure</h3>
                <p className="text-slate-500">From pickup to the final &ldquo;OK&rdquo; scan, your goods are tracked, insured, and handled by vetted professionals.</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-md">
              <CardContent className="pt-6 text-center px-6 pb-8">
                <div className="inline-flex p-3 rounded-lg bg-green-100 text-green-600 mb-4">
                  <Smartphone className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">Digital Tracking</h3>
                <p className="text-slate-500">Stop guessing. Our system provides live updates at every checkpoint. Both sellers and buyers see the same status.</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-md">
              <CardContent className="pt-6 text-center px-6 pb-8">
                <div className="inline-flex p-3 rounded-lg bg-purple-100 text-purple-600 mb-4">
                  <Truck className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">Optimized Routes</h3>
                <p className="text-slate-500">From Jogoo Road to Westlands, our fleet covers key Nairobi zones daily with precision routing.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* --- HOW IT WORKS --- */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Our 4-Point Security Process</h2>
            <p className="text-slate-600">Every package goes through four mandatory scans.</p>
          </div>

          <div className="relative">
            {/* Desktop Line */}
            <div className="hidden md:block absolute top-8 left-0 w-full h-0.5 bg-slate-100 -z-10"></div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
              {[
                { step: 1, code: "PU", title: "Pickup", desc: "Collection scan from shop owner", color: "bg-blue-700" },
                { step: 2, code: "WS", title: "Warehouse", desc: "Sorted at our central facility", color: "bg-indigo-600" },
                { step: 3, code: "LV", title: "Load Vehicle", desc: "Out for final delivery", color: "bg-purple-600" },
                { step: 4, code: "OK", title: "Delivered", desc: "Handover with digital signature", color: "bg-green-600" },
              ].map((item) => (
                <div key={item.step} className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm text-center">
                  <div className={`w-12 h-12 ${item.color} text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4 border-4 border-white shadow-lg`}>
                    {item.step}
                  </div>
                  <h3 className="font-bold text-lg mb-1">{item.code} ({item.title})</h3>
                  <p className="text-sm text-slate-500">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* --- TESTIMONIALS --- */}
      <section className="py-16 bg-slate-50 border-t border-slate-200">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">What Our Clients Say</h2>
            <p className="text-slate-600">Trusted by top Instagram and WhatsApp sellers in Nairobi.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { name: "Sarah K.", role: "Boutique Owner", quote: "Finally, a courier service that doesn't lose packages! The tracking gives my customers peace of mind." },
              { name: "David O.", role: "Electronics Dealer", quote: "The 4-step scan process is brilliant. I know exactly when my items reach the warehouse." },
              { name: "Wanjiku M.", role: "Online Seller", quote: "Professional riders and great support. Highly recommended for any Nairobi business." },
            ].map((t, i) => (
              <Card key={i} className="border-none shadow-md">
                <CardContent className="p-6">
                  <div className="flex text-yellow-400 mb-4">
                    {[...Array(5)].map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}
                  </div>
                  <p className="text-slate-700 italic mb-4">&ldquo;{t.quote}&rdquo;</p>
                  <div>
                    <p className="font-bold text-slate-900">{t.name}</p>
                    <p className="text-xs text-slate-500 uppercase font-semibold">{t.role}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* --- FAQ SECTION --- */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4 sm:px-6 max-w-4xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Frequently Asked Questions</h2>
            <p className="text-slate-600">Common questions about our delivery services.</p>
          </div>

          <div className="space-y-4">
            {[
              { q: "Do you offer same-day delivery?", a: "Yes! Orders picked up before 11 AM are delivered the same day within Nairobi." },
              { q: "How do I pay for delivery?", a: "We accept M-Pesa (Prepaid) and Cash on Delivery options depending on your agreement." },
              { q: "What areas do you cover?", a: "We currently cover Nairobi and its environs." },
              { q: "Is my package insured?", a: "All packages are insured against loss or damage while in our custody ." },
            ].map((faq, i) => (
              <details key={i} className="group border border-slate-200 rounded-lg open:bg-slate-50">
                <summary className="flex items-center justify-between p-4 cursor-pointer font-medium text-slate-900">
                  <span className="flex items-center gap-3">
                    <HelpCircle className="h-5 w-5 text-blue-700" />
                    {faq.q}
                  </span>
                  <span className="transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="px-4 pb-4 pt-0 text-slate-600 ml-8">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* --- CONTACT SECTION --- */}
      <section className="py-16 bg-slate-900 text-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            
            {/* Contact Info */}
            <div>
              <h2 className="text-3xl font-bold mb-6">Get in Touch</h2>
              <p className="text-slate-300 mb-8 leading-relaxed">
                Have questions or need a custom quote for your business? 
                Our support team is available Mon-Sat, 8 AM - 6 PM.
              </p>
              
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-white/10 rounded-lg">
                    <MapPin className="h-6 w-6 text-blue-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Head Office</h3>
                    <p className="text-slate-400">Industrial Area<br />Nairobi, Kenya</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="p-3 bg-white/10 rounded-lg">
                    <Phone className="h-6 w-6 text-green-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Phone Support</h3>
                    <p className="text-slate-400">+254 700 123 456<br />+254 722 987 654</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="p-3 bg-white/10 rounded-lg">
                    <Mail className="h-6 w-6 text-purple-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Email</h3>
                    <p className="text-slate-400">support@fp-courier.com<br />sales@fp-courier.com</p>
                  </div>
                </div>
              </div>
            </div>

            {/* --- REPLACED WITH COMPONENT --- */}
            <ContactForm />

          </div>
        </div>
      </section>

      {/* --- CTA SECTION --- */}
      <section className="py-20 bg-blue-700 text-white text-center">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">Ready to streamline your logistics?</h2>
          <p className="text-blue-100 text-lg mb-8 max-w-2xl mx-auto">
            Create an account today and start shipping with confidence. No hidden fees, just reliable service.
          </p>
          <Link href="/sign-up">
            <Button size="lg" className="bg-white text-blue-700 hover:bg-blue-50 text-lg px-10 py-6 font-bold shadow-lg">
              Get Started Now
            </Button>
          </Link>
        </div>
      </section>

      {/* --- FOOTER --- */}
      <footer className="bg-slate-950 text-slate-400 py-12 border-t border-slate-900">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="text-center md:text-left">
              <span className="text-2xl font-bold text-white tracking-tight">F&P Courier</span>
              <p className="text-sm mt-2 text-slate-500">Secure. Reliable. Digital.</p>
            </div>
            
            <div className="flex flex-wrap justify-center gap-6 text-sm">
              <Link href="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link>
              <Link href="/terms-of-service" className="hover:text-white transition-colors">Terms of Service</Link>
              <Link href="/cookie-policy" className="hover:text-white transition-colors">Cookie Policy</Link>
            </div>

            <div className="text-xs text-slate-600">
              © 2025 F&P Courier Ltd. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}