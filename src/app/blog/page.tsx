import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { readCmsState } from "@/lib/db";
import { AEO_GUIDES } from "@/data/guides";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

export const revalidate = 60;

export const metadata: Metadata = buildPageMetadata({
  title: "Kolhapur IT & Laptop Buying Guides | Shree Enterprises",
  description:
    "Practical buying guides for Kolhapur students, CA offices, and clinics covering Dell, HP, and Lenovo laptops, Tally Prime PCs, and stable office Wi-Fi setups.",
  path: "/blog",
});

export default async function BlogIndexPage() {
  const state = await readCmsState();

  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Buying Guides", path: "/blog" },
        ])}
      />
      <SiteHeader shopCard={state.shopCard} />

      <main id="main-content" className="pt-20">
        <section className="bg-[#0b1220] py-14 text-white">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Kolhapur IT Knowledge Base</span>
            </p>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-5xl">
              Practical Computer, Networking &amp; Software Buying Guides
            </h1>
            <p className="mt-3 max-w-3xl text-base text-slate-200">
              Clear, structured guides prepared for students, accounting teams, and small offices across
              Kolhapur before choosing new hardware or software licenses.
            </p>
          </div>
        </section>

        <section className="bg-[var(--bg-primary)] py-14">
          <div className="mx-auto grid max-w-5xl gap-6 px-4 sm:px-6 lg:px-8">
            {AEO_GUIDES.map((g) => (
              <article
                key={g.slug}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
              >
                <span className="text-xs font-bold uppercase tracking-wider text-[#c62828]">
                  {g.audience}
                </span>
                <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
                  {g.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{g.directAnswer}</p>
                <Link
                  href={`/blog/${g.slug}`}
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0f172a] px-5 text-sm font-bold text-white hover:bg-slate-800"
                >
                  <span>Read Full Buying Guide</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter shopCard={state.shopCard} brands={state.brands} settings={state.settings} />
      <FloatingWhatsApp whatsappDigits={state.shopCard.whatsappDigits} />
    </>
  );
}

