import type { Metadata } from "next";
import Link from "next/link";
import { readCmsState } from "@/lib/db";
import { buildBreadcrumbJsonLd, buildLocalBusinessJsonLd, buildPageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { AboutSection } from "@/components/home/AboutSection";
import { LocalCallout } from "@/components/home/LocalCallout";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

export const revalidate = 60;

export const metadata: Metadata = buildPageMetadata({
  title: "About Amit Gadgil & Shree Enterprises | IT in Kolhapur",
  description:
    "Meet Amit Gadgil, Business Head at Shree Enterprises in 3rd Lane, Rajarampuri, Kolhapur—your partner for genuine computers, hardware, and authorized software.",
  path: "/about",
});

export default async function AboutPage() {
  const state = await readCmsState();
  const schemas = [
    buildLocalBusinessJsonLd({
      shopCard: state.shopCard,
      settings: state.settings,
      brands: state.brands,
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "About", path: "/about" },
    ]),
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <SiteHeader shopCard={state.shopCard} />

      <main id="main-content" className="pt-20">
        <section className="bg-[#0b1220] py-14 text-white">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <nav aria-label="Breadcrumb" className="text-xs text-slate-400">
              <Link href="/" className="hover:text-white">
                Home
              </Link>{" "}
              / <span className="text-amber-300">About Us</span>
            </nav>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-5xl">
              About Shree Enterprises — Kolhapur&rsquo;s IT Hardware &amp; Software Partner
            </h1>
            <p className="speakable-answer mt-4 max-w-3xl text-base leading-relaxed text-slate-200">
              Led by Business Head {state.shopCard.ownerName} at {state.shopCard.streetAddress},{" "}
              {state.shopCard.city}, Shree Enterprises serves students, homes, clinics, schools,
              and commercial offices with genuine computers, peripherals, networking hardware, and
              authorized Microsoft &amp; AVG software.
            </p>
          </div>
        </section>

        <AboutSection shopCard={state.shopCard} />

        <section className="bg-white py-14">
          <div className="mx-auto grid max-w-5xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-slate-200 bg-[var(--bg-primary)] p-6">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                Warranty &amp; Support Policy
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {state.settings.warrantyPolicyText}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[var(--bg-primary)] p-6">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                Transparent Pricing Approach
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {state.settings.pricingPolicyText}
              </p>
            </div>
          </div>
        </section>

        <LocalCallout whatsappDigits={state.shopCard.whatsappDigits} />
      </main>

      <SiteFooter shopCard={state.shopCard} brands={state.brands} settings={state.settings} />
      <FloatingWhatsApp whatsappDigits={state.shopCard.whatsappDigits} />
    </>
  );
}

