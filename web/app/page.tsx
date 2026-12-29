import { ArrowRight, Mail, MapPin, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { BodaRider, Skyline } from "@/components/brand/Illustrations";
import { Logo } from "@/components/brand/Logo";
import { ContactForm } from "@/components/features/ContactForm";
import { Button } from "@/components/ui/button";

const SCANS = [
  { code: "PU", title: "Pickup", text: "We scan the parcel at your shop, so it is on record before it leaves your hands." },
  { code: "WS", title: "Warehouse", text: "It is scanned in and sorted at our central facility." },
  { code: "LV", title: "Load vehicle", text: "A rider takes it out. From here you can follow them on the map." },
  { code: "OK", title: "Delivered", text: "The receiver gives their delivery code or signs. Then it is closed." },
];

const QUOTES = [
  { name: "Sarah K.", role: "Boutique owner", quote: "Finally, a courier service that doesn’t lose packages! The tracking gives my customers peace of mind." },
  { name: "David O.", role: "Electronics dealer", quote: "The 4-step scan process is brilliant. I know exactly when my items reach the warehouse." },
  { name: "Wanjiku M.", role: "Online seller", quote: "Professional riders and great support. Highly recommended for any Nairobi business." },
];

const FAQ = [
  { q: "Do you offer same-day delivery?", a: "Yes. Orders picked up before 11 AM are delivered the same day within Nairobi." },
  { q: "How do I pay for delivery?", a: "We accept M-Pesa (prepaid) and cash on delivery, depending on your agreement." },
  { q: "What areas do you cover?", a: "We currently cover Nairobi and its environs." },
  { q: "Is my package insured?", a: "All packages are insured against loss or damage while in our custody." },
];

const wrap = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

export default function PublicHomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-brand text-ink">
        <Skyline className="absolute inset-x-0 bottom-10 h-3/5 w-full text-[#f0480c]" />
        <div className={`${wrap} relative grid grid-cols-1 lg:min-h-[min(calc(100dvh-6.5rem),46rem)] lg:grid-cols-2`}>
          <div className="pb-8 pt-10 sm:pt-16 lg:self-center lg:py-10">
            <h1 className="font-display text-[clamp(4rem,8vw,7.5rem)] uppercase">
              Across Nairobi <span className="whitespace-nowrap">by tonight</span>
            </h1>
            <p className="mt-6 max-w-md text-lg font-medium sm:text-xl">
              Parcels picked up before 11 AM arrive the same day. You and your customer follow the rider on the same map.
            </p>
            <form action="/track" className="mt-8 flex max-w-lg gap-2 rounded-2xl bg-white p-2 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
              <label htmlFor="hero-number" className="sr-only">Tracking number</label>
              <input id="hero-number" name="number" required maxLength={30} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="Tracking number" className="h-12 min-w-0 flex-1 px-3 font-mono text-lg uppercase outline-none placeholder:font-sans placeholder:normal-case placeholder:text-stone-600" />
              <Button type="submit" size="lg" className="bg-ink px-6 text-white hover:bg-ink-raised">Track</Button>
            </form>
            <Link href="/portal/create" className="mt-5 inline-flex items-center gap-2 py-2 font-semibold underline decoration-2 underline-offset-4">
              Send a parcel <ArrowRight aria-hidden className="size-5" />
            </Link>
          </div>
          <BodaRider className="relative mx-auto w-full max-w-md animate-ride-in self-end lg:-mr-6 lg:max-w-none" />
        </div>
        <div aria-hidden className="relative h-10 bg-ink">
          <div className="absolute inset-x-0 top-1/2 border-t-4 border-dashed border-white/50" />
        </div>
      </section>

      <section className="bg-white py-20 lg:py-28">
        <div className={wrap}>
          <h2 className="font-display max-w-3xl text-5xl sm:text-7xl">Four scans between your shop and their door</h2>
          <ol className="mt-14 grid gap-y-10 md:grid-cols-4">
            {SCANS.map((s, i) => (
              <li key={s.code} className="relative pl-20 md:pl-0 md:pr-8">
                {i < SCANS.length - 1 && <span aria-hidden className="absolute left-7 top-14 h-full border-l-3 border-dashed border-stone-300 md:left-16 md:top-7 md:h-auto md:w-[calc(100%-4rem)] md:border-l-0 md:border-t-3" />}
                <span aria-hidden className={`font-display absolute left-0 top-0 grid size-14 place-items-center rounded-full text-2xl md:static ${i === SCANS.length - 1 ? "bg-brand text-ink" : "bg-ink text-white"}`}>{s.code}</span>
                <h3 className="text-xl font-bold md:mt-6">{s.title}</h3>
                <p className="mt-2 text-stone-700">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="py-20 lg:py-28">
        <div className={`${wrap} grid gap-4 lg:grid-cols-3`}>
          <figure className="flex flex-col justify-between rounded-3xl bg-ink p-8 text-white sm:p-10 lg:col-span-2 lg:row-span-2">
            <blockquote className="font-display text-4xl leading-none sm:text-6xl">&ldquo;{QUOTES[0].quote}&rdquo;</blockquote>
            <figcaption className="mt-10"><span className="font-bold text-brand">{QUOTES[0].name}</span> <span className="text-stone-300">{QUOTES[0].role}</span></figcaption>
          </figure>
          {QUOTES.slice(1).map((t) => (
            <figure key={t.name} className="flex flex-col justify-between rounded-3xl bg-white p-8">
              <blockquote className="text-lg font-medium">&ldquo;{t.quote}&rdquo;</blockquote>
              <figcaption className="mt-6"><span className="font-bold">{t.name}</span> <span className="text-stone-600">{t.role}</span></figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="bg-white py-20 lg:py-28">
        <div className={`${wrap} grid gap-14 lg:grid-cols-2 lg:gap-20`}>
          <div>
            <h2 className="font-display text-5xl sm:text-6xl">Before you send</h2>
            <div className="mt-8 border-t-2 border-ink">
              {FAQ.map(({ q, a }) => (
                <details key={q} className="group border-b border-stone-300">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-semibold transition-colors hover:text-brand-strong [&::-webkit-details-marker]:hidden">
                    {q}
                    <Plus aria-hidden className="size-5 shrink-0 transition-transform group-open:rotate-45" />
                  </summary>
                  <p className="max-w-prose pb-6 text-stone-700">{a}</p>
                </details>
              ))}
            </div>
            <address className="mt-10 space-y-4 not-italic">
              <p className="flex gap-3"><MapPin aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-strong" /> Industrial Area, Nairobi</p>
              <p className="flex gap-3">
                <Phone aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-strong" />
                <span><a href="tel:+254700123456" className="hover:underline">+254 700 123 456</a><br /><a href="tel:+254722987654" className="hover:underline">+254 722 987 654</a><br /><span className="text-stone-600">Monday to Saturday, 8 AM to 6 PM</span></span>
              </p>
              <p className="flex gap-3">
                <Mail aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-strong" />
                <span><a href="mailto:support@fp-courier.com" className="hover:underline">support@fp-courier.com</a><br /><a href="mailto:sales@fp-courier.com" className="hover:underline">sales@fp-courier.com</a></span>
              </p>
            </address>
          </div>
          <ContactForm />
        </div>
      </section>

      <footer className="bg-ink text-white">
        <div className={`${wrap} py-16 lg:py-20`}>
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <p className="font-display max-w-3xl text-6xl uppercase sm:text-8xl">Got a parcel waiting?</p>
            <Button asChild size="lg" className="h-14 px-8 text-lg"><Link href="/sign-up">Create an account</Link></Button>
          </div>
          <div className="mt-16 flex flex-col gap-6 border-t border-white/15 pt-8 text-sm text-stone-300 md:flex-row md:items-center md:justify-between">
            <Logo className="text-white" />
            <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2">
              <Link href="/privacy-policy" className="hover:text-white">Privacy policy</Link>
              <Link href="/terms-of-service" className="hover:text-white">Terms of service</Link>
              <Link href="/cookie-policy" className="hover:text-white">Cookie policy</Link>
            </nav>
            <p>© {new Date().getFullYear()} F&amp;P Courier Ltd</p>
          </div>
        </div>
      </footer>
    </>
  );
}
