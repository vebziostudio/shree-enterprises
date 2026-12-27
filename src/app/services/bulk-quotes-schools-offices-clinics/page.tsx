import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Check, MessageCircle, Phone } from "lucide-react";
import { readCmsState } from "@/lib/db";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
  buildSpeakableJsonLd,
} from "@/lib/seo";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { JsonLd } from "@/components/seo/JsonLd";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

export const revalidate = 60;

export const metadata: Metadata = buildPageMetadata({
  title: "Bulk IT Quotes: Schools & Offices | Shree Enterprises",
  description:
    "Request multi-unit quotations for desktops, laptops, BenQ displays, Cisco and D-Link LAN switches, and Microsoft/AVG licenses for Kolhapur schools and offices.",
  path: "/services/bulk-quotes-schools-offices-clinics",
});

const BUNDLES = [
  {
    audience: "Coaching Institutes & Schools",
    title: "Computer Lab & Classroom Systems Bundle",
    items: [
      "Matching Dell / HP / Lenovo desktops or laptops",
      "BenQ eye-care monitors & Logitech keyboards/mice",
      "Cisco Systems / D-Link 16 or 24-port gigabit lab switch",
      "Multi-seat genuine Microsoft Windows & AVG security",
    ],
  },
  {
    audience: "Offices, CA Firms & Distributors",
    title: "Tally & GST Multi-Desk Office Bundle",
    items: [
      "Intel Core office PCs configured for Tally Prime & GST",
      "Structured Ethernet LAN router + switch setup",
      "Microsoft Office / 365 genuine commercial keys",
      "AVG Authorized Reseller endpoint protection",
    ],
  },
  {
    audience: "Clinics, Hospitals & Diagnostic Centers",
    title: "Front-Desk & Doctor Cabin IT Setup",
    items: [
      "Silent compact desktops or business laptops",
      "Reliable dual-band Wi-Fi + wired reception LAN",
      "Creative audio & Logitech webcams for tele-consultations",
      "Licensed OS & antivirus protecting patient records",
    ],
  },
];

export default async function BulkQuotesPage() {
  const state = await readCmsState();
  const waBulk = buildWhatsAppUrl(
    "Hello Shree Enterprises, I need a bulk IT quotation for our school / office / clinic / coaching class in Kolhapur.",
    state.shopCard.whatsappDigits
  );

  const faqs = [
    {
      id: "bulk-1",
      question: "How do schools, offices, or clinics request a multi-unit IT quotation in Kolhapur?",
      answer:
        "Message +91 7875359705 on WhatsApp, call +91 8446081010, or email shreeenterprise1010@gmail.com with your unit quantities and required brands. Amit Gadgil provides itemized written quotations for desktops, laptops, networking gear, and multi-seat licenses.",
      pageScope: "bulk",
      isSpeakable: true,
      sortOrder: 1,
      isActive: true,
      updatedAt: new Date().toISOString(),
    },
  ];

  const schemas = [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Bulk Quotes", path: "/services/bulk-quotes-schools-offices-clinics" },
    ]),
    buildFaqJsonLd(faqs),
    buildSpeakableJsonLd("/services/bulk-quotes-schools-offices-clinics", [".speakable-answer"]),
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <SiteHeader shopCard={state.shopCard} />

      <main id="main-content" className="pt-20">
        <section className="bg-[#0b1220] py-14 text-white">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span>Institutional &amp; B2B IT Supply</span>
            </p>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-5xl">
              Bulk IT Quotes for Schools, Offices, Clinics &amp; Coaching Classes in Kolhapur
            </h1>

            <h2 className="mt-6 font-display text-lg font-bold text-[#f07832]">
              Can institutions in Kolhapur get multi-unit computer, LAN, and software quotes?
            </h2>
            <p className="speakable-answer mt-2 text-base leading-relaxed text-slate-200">
              Yes. Shree Enterprises in 3rd Lane, Rajarampuri prepares direct institutional and
              commercial quotations for 3+ desktops, laptops, BenQ classroom displays, D-Link and
              Cisco LAN switches, and multi-PC Microsoft and AVG antivirus licenses across Kolhapur.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={waBulk}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#15803d] px-6 text-sm font-bold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Request Bulk Quote on WhatsApp</span>
              </a>
              <a
                href={`tel:${state.shopCard.phoneE164}`}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#c62828] px-6 text-sm font-bold text-white"
              >
                <Phone className="h-4 w-4" />
                <span>Call {state.shopCard.phoneDisplay}</span>
              </a>
            </div>
          </div>
        </section>

        <section className="bg-[var(--bg-primary)] py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Recommended Institutional IT Bundles
            </h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {BUNDLES.map((b) => (
                <article
                  key={b.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <span className="text-xs font-bold uppercase tracking-wider text-[#991b1b]">
                    {b.audience}
                  </span>
                  <h3 className="mt-2 font-display text-xl font-extrabold text-slate-900">
                    {b.title}
                  </h3>
                  <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                    {b.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>

            <div className="mt-10 text-center">
              <Link
                href="/contact"
                className="inline-flex min-h-[48px] items-center rounded-xl bg-[#0f172a] px-6 text-sm font-bold text-white"
              >
                Submit Detailed Requirement Form →
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter shopCard={state.shopCard} brands={state.brands} settings={state.settings} />
      <FloatingWhatsApp whatsappDigits={state.shopCard.whatsappDigits} />
    </>
  );
}

