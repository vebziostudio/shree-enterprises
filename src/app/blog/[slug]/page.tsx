import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, MessageCircle } from "lucide-react";
import { AEO_GUIDES } from "@/data/guides";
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

export async function generateStaticParams() {
  return AEO_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = AEO_GUIDES.find((g) => g.slug === slug);
  if (!guide) return {};
  return buildPageMetadata({
    title: guide.seoTitle,
    description: guide.metaDescription,
    path: `/blog/${guide.slug}`,
  });
}

export default async function BuyingGuideArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = AEO_GUIDES.find((g) => g.slug === slug);
  if (!guide) notFound();

  const state = await readCmsState();
  const waHref = buildWhatsAppUrl(
    `Hello Shree Enterprises, I read "${guide.title}" and would like recommendations & pricing.`,
    state.shopCard.whatsappDigits
  );

  const faqEntities = guide.faqs.map((f, i) => ({
    id: `${guide.slug}-faq-${i}`,
    question: f.q,
    answer: f.a,
    pageScope: guide.slug,
    isSpeakable: true,
    sortOrder: i + 1,
    isActive: true,
    updatedAt: new Date().toISOString(),
  }));

  const schemas = [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Buying Guides", path: "/blog" },
      { name: guide.title, path: `/blog/${guide.slug}` },
    ]),
    buildFaqJsonLd(faqEntities),
    buildSpeakableJsonLd(`/blog/${guide.slug}`, [".speakable-answer"]),
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <SiteHeader shopCard={state.shopCard} />

      <main id="main-content" className="pt-20">
        <article>
          <header className="bg-[#0b1220] py-14 text-white">
            <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
              <Link
                href="/blog"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>All Buying Guides</span>
              </Link>
              <p className="mt-4 text-xs font-bold uppercase tracking-widest text-amber-300">
                {guide.audience}
              </p>
              <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-5xl">
                {guide.title}
              </h1>

              <h2 className="mt-6 font-display text-lg font-bold text-[#f07832]">
                {guide.questionH2}
              </h2>
              <p className="speakable-answer mt-2 text-base leading-relaxed text-slate-200">
                {guide.directAnswer}
              </p>
            </div>
          </header>

          <div className="bg-[var(--bg-primary)] py-14">
            <div className="mx-auto max-w-4xl space-y-10 px-4 sm:px-6 lg:px-8">
              {/* Structured Comparison Table (AEO extractable) */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-200 px-6 py-4">
                  <h2 className="font-display text-xl font-extrabold text-slate-900">
                    Quick Specification Comparison Table
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600">
                      <tr>
                        <th className="px-6 py-3">Tier</th>
                        <th className="px-6 py-3">Recommended Specs</th>
                        <th className="px-6 py-3">Ideal Use Case</th>
                        <th className="px-6 py-3">Brands</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {guide.comparisonRows.map((row) => (
                        <tr key={row.tier}>
                          <td className="px-6 py-4 font-bold text-slate-900">{row.tier}</td>
                          <td className="px-6 py-4 text-slate-700">{row.recommendedSpecs}</td>
                          <td className="px-6 py-4 text-slate-600">{row.idealUseCase}</td>
                          <td className="px-6 py-4 font-semibold text-[#c62828]">{row.brands}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {guide.sections.map((sec) => (
                <section key={sec.heading} className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                  <h2 className="font-display text-2xl font-extrabold text-slate-900">
                    {sec.heading}
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-slate-700">{sec.body}</p>
                  {sec.bullets && (
                    <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                      {sec.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}

              <div className="rounded-2xl bg-[#0b1220] p-6 text-white sm:p-8">
                <h2 className="font-display text-xl font-extrabold">
                  Need Stock &amp; Pricing in Kolhapur Today?
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Contact Business Head {state.shopCard.ownerName} at {state.shopCard.streetAddress},{" "}
                  {state.shopCard.city}.
                </p>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#15803d] px-6 text-sm font-bold text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Chat on WhatsApp ({state.shopCard.whatsappDisplay})</span>
                </a>
              </div>
            </div>
          </div>
        </article>
      </main>

      <SiteFooter shopCard={state.shopCard} brands={state.brands} settings={state.settings} />
      <FloatingWhatsApp whatsappDigits={state.shopCard.whatsappDigits} />
    </>
  );
}

