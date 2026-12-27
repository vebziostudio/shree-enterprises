import type { Metadata } from "next";
import Link from "next/link";
import { readCmsState } from "@/lib/db";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
  buildSpeakableJsonLd,
  resolveLastUpdatedIso,
} from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { FaqSection } from "@/components/home/FaqSection";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

export const revalidate = 60;

export const metadata: Metadata = buildPageMetadata({
  title: "IT Buyer FAQs: Laptops & Software | Shree Enterprises",
  description:
    "Get answers on buying genuine laptops, Tally/GST desktops, Microsoft Office, AVG antivirus, warranty coverage, and bulk IT quotes in Rajarampuri, Kolhapur.",
  path: "/faq",
});

export default async function FaqPage() {
  const state = await readCmsState();
  const activeFaqs = state.faqs.filter((f) => f.isActive);
  const lastUpdatedIso = resolveLastUpdatedIso({
    shopCard: state.shopCard,
    settings: state.settings,
    faqs: activeFaqs,
  });

  const schemas = [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "FAQ", path: "/faq" },
    ]),
    buildFaqJsonLd(activeFaqs),
    buildSpeakableJsonLd("/faq", [".speakable-answer"]),
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <SiteHeader shopCard={state.shopCard} />

      <main id="main-content" className="pt-20">
        <section className="bg-[#0b1220] py-12 text-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <nav aria-label="Breadcrumb" className="text-xs text-slate-400">
              <Link href="/" className="hover:text-white">
                Home
              </Link>{" "}
              / <span className="text-amber-300">FAQ</span>
            </nav>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-5xl">
              Frequently Asked Questions — Shree Enterprises Kolhapur
            </h1>
            <p className="speakable-answer mt-3 text-base text-slate-200">
              Direct answers for Kolhapur students, families, clinics, and commercial teams about stock
              checks, genuine Microsoft &amp; AVG licensing, warranty terms, and bulk quotes.
            </p>
          </div>
        </section>

        <FaqSection
          faqs={activeFaqs}
          brands={state.brands}
          shopCard={state.shopCard}
          lastUpdatedIso={lastUpdatedIso}
          showAllLink={false}
        />
      </main>

      <SiteFooter shopCard={state.shopCard} brands={state.brands} settings={state.settings} />
      <FloatingWhatsApp whatsappDigits={state.shopCard.whatsappDigits} />
    </>
  );
}

