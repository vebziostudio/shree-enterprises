import type { Metadata } from "next";
import Link from "next/link";
import { readCmsState } from "@/lib/db";
import { buildBreadcrumbJsonLd, buildLocalBusinessJsonLd, buildPageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ContactMapSection } from "@/components/home/ContactMapSection";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

export const revalidate = 60;

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Shree Enterprises | Rajarampuri, Kolhapur Map",
  description:
    "Visit Shree Enterprises at 3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur. Call +91 8446081010 or WhatsApp +91 7875359705 for today's live IT quotes.",
  path: "/contact",
});

export default async function ContactPage() {
  const state = await readCmsState();
  const schemas = [
    buildLocalBusinessJsonLd({
      shopCard: state.shopCard,
      settings: state.settings,
      brands: state.brands,
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Contact", path: "/contact" },
    ]),
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <SiteHeader shopCard={state.shopCard} />

      <main id="main-content" className="pt-20">
        <section className="bg-[#0b1220] py-12 text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <nav aria-label="Breadcrumb" className="text-xs text-slate-400">
              <Link href="/" className="hover:text-white">
                Home
              </Link>{" "}
              / <span className="text-amber-300">Contact</span>
            </nav>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-5xl">
              Contact Shree Enterprises — Rajarampuri, Kolhapur
            </h1>
            <p className="speakable-answer mt-3 max-w-3xl text-base text-slate-200">
              Reach Business Head {state.shopCard.ownerName} by phone ({state.shopCard.phoneDisplay}),
              WhatsApp ({state.shopCard.whatsappDisplay}), or visit {state.shopCard.streetAddress},{" "}
              {state.shopCard.city} {state.shopCard.postalCode} for genuine computer systems, hardware,
              and software quotes.
            </p>
          </div>
        </section>

        <ContactMapSection shopCard={state.shopCard} />
      </main>

      <SiteFooter shopCard={state.shopCard} brands={state.brands} settings={state.settings} />
      <FloatingWhatsApp whatsappDigits={state.shopCard.whatsappDigits} />
    </>
  );
}

