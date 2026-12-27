import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck, Phone, MessageCircle, Check, ArrowLeft } from "lucide-react";
import { readCmsState } from "@/lib/db";
import { refreshSignedMediaUrl } from "@/lib/storage";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildLocalBusinessJsonLd,
  buildPageMetadata,
  buildSpeakableJsonLd,
} from "@/lib/seo";
import { buildProductInquiryWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { JsonLd } from "@/components/seo/JsonLd";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

export const revalidate = 60;

export async function generateStaticParams() {
  const state = await readCmsState();
  return state.brands.filter((b) => b.isActive).map((b) => ({ slug: b.slug }));
}

function buildBrandTitle(name: string): string {
  const candidates = [
    `Buy Genuine ${name} Products in Kolhapur | Shree Store`,
    `Buy Genuine ${name} Products in Kolhapur | Shree Enterprises`,
    `${name} Genuine Products in Kolhapur | Shree Enterprises`,
    `${name} IT Products in Kolhapur | Shree Enterprises`,
  ];
  return candidates.find((c) => c.length >= 50 && c.length <= 60) || candidates[0].slice(0, 60);
}

function buildBrandDescription(name: string, tagline: string): string {
  const candidates = [
    `Buy genuine ${name} (${tagline}) at Shree Enterprises, 3rd Lane, Rajarampuri, Kolhapur. Call +91 8446081010 for today's live stock & quotes.`,
    `Buy genuine ${name} (${tagline}) at Shree Enterprises, Rajarampuri, Kolhapur. Call +91 8446081010 for today's stock, warranty, and quotes.`,
    `Shop genuine ${name} (${tagline}) at Shree Enterprises, Rajarampuri, Kolhapur. Call +91 8446081010 for current stock & warranty.`,
    `Buy genuine ${name} products at Shree Enterprises, 3rd Lane, Rajarampuri, Kolhapur. Call +91 8446081010 for today's live stock and quotes.`,
  ];
  return candidates.find((c) => c.length >= 140 && c.length <= 160) || candidates[3].slice(0, 160);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const state = await readCmsState();
  const brand = state.brands.find((b) => b.slug === slug);
  if (!brand) return {};

  return buildPageMetadata({
    title: buildBrandTitle(brand.name),
    description: buildBrandDescription(brand.name, brand.tagline),
    path: `/brands/${brand.slug}`,
  });
}

export default async function BrandDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const state = await readCmsState();
  const brand = state.brands.find((b) => b.slug === slug && b.isActive);
  if (!brand) notFound();

  const matchingProducts = state.products
    .filter(
      (p) =>
        p.isActive &&
        !p.deletedAt &&
        p.brandSlug.trim().toLowerCase() === brand.slug.toLowerCase()
    )
    .sort((a, b) => {
      const timeDiff = Date.parse(b.updatedAt || "") - Date.parse(a.updatedAt || "");
      if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
      return a.sortOrder - b.sortOrder;
    })
    .map((p) => ({
      ...p,
      imageUrl: refreshSignedMediaUrl(p.imageUrl),
    }));
  const matchingCategories = state.categories.filter((c) =>
    brand.categories.includes(c.id)
  );

  const brandFaqs = [
    {
      id: `${brand.slug}-faq-1`,
      question: `Where can I buy genuine ${brand.name} products in Kolhapur?`,
      answer: brand.aeoIntroAnswer,
      pageScope: brand.slug,
      isSpeakable: true,
      sortOrder: 1,
      isActive: true,
      updatedAt: new Date().toISOString(),
    },
    {
      id: `${brand.slug}-faq-2`,
      question: `How do I check current ${brand.name} pricing and warranty support?`,
      answer: `Call +91 8446081010 or message +91 7875359705 on WhatsApp for real-time ${brand.name} availability and quotes. ${brand.warrantyNote}`,
      pageScope: brand.slug,
      isSpeakable: true,
      sortOrder: 2,
      isActive: true,
      updatedAt: new Date().toISOString(),
    },
  ];

  const waHref = buildWhatsAppUrl(
    buildProductInquiryWhatsAppMessage({
      itemName: `${brand.name} (${brand.tagline})`,
      brand: brand.name,
    }),
    state.shopCard.whatsappDigits
  );

  const schemas = [
    buildLocalBusinessJsonLd({
      shopCard: state.shopCard,
      settings: state.settings,
      brands: state.brands,
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Brands", path: "/#brands" },
      { name: brand.name, path: `/brands/${brand.slug}` },
    ]),
    buildFaqJsonLd(brandFaqs),
    buildSpeakableJsonLd(`/brands/${brand.slug}`, [".speakable-answer"]),
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <SiteHeader shopCard={state.shopCard} />

      <main id="main-content" className="pt-20">
        <section className="bg-[#0b1220] py-14 text-white">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <Link
              href="/#brands"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All 12 Partner Brands</span>
            </Link>

            <div className="mt-6 flex flex-wrap items-center gap-5">
              <div className="rounded-2xl bg-white px-6 py-4 shadow-md">
                <img
                  src={brand.logoUrl}
                  alt={`${brand.name} official logo`}
                  width={150}
                  height={48}
                  className="h-11 w-auto object-contain"
                />
              </div>
              <div>
                {brand.isAuthorizationVerified && brand.badge && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c62828] px-3 py-1 text-xs font-bold text-white">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {brand.badge}
                  </span>
                )}
                <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">
                  {brand.name} Products &amp; Solutions in Kolhapur
                </h1>
                <p className="mt-1 text-sm font-semibold text-amber-300">{brand.tagline}</p>
              </div>
            </div>

            <h2 className="mt-7 font-display text-lg font-bold text-[#f07832]">
              Where can I buy genuine {brand.name} products in Rajarampuri, Kolhapur?
            </h2>
            <p className="speakable-answer mt-2 text-base leading-relaxed text-slate-200">
              {brand.aeoIntroAnswer}
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#15803d] px-6 text-sm font-bold text-white hover:bg-[#166534]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Inquire {brand.name} on WhatsApp</span>
              </a>
              <a
                href={`tel:${state.shopCard.phoneE164}`}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#c62828] px-6 text-sm font-bold text-white hover:bg-[#a71f1f]"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>Call {state.shopCard.phoneDisplay}</span>
              </a>
            </div>
          </div>
        </section>

        <section className="bg-[var(--bg-primary)] py-14">
          <div className="mx-auto max-w-5xl space-y-10 px-4 sm:px-6 lg:px-8">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-xl font-extrabold text-slate-900">
                  {brand.name} Product Types Available
                </h2>
                <p className="mt-2 text-sm text-slate-600">{brand.description}</p>
                <ul className="mt-4 space-y-2 text-sm text-slate-800">
                  {brand.productTypes.map((pt) => (
                    <li key={pt} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-xl font-extrabold text-slate-900">
                  Warranty &amp; Category Links
                </h2>
                <p className="mt-2 text-sm text-slate-600">{brand.warrantyNote}</p>
                <p className="mt-2 text-xs font-semibold text-slate-500">
                  {state.settings.pricingPolicyText}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {matchingCategories.map((cat) => (
                    <Link
                      key={cat.slug}
                      href={`/${cat.slug}`}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-900 hover:border-[#c62828] hover:text-[#c62828]"
                    >
                      {cat.name} →
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {matchingProducts.length > 0 && (
              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  Featured {brand.name} Products &amp; Setups
                </h2>
                <div className="mt-4 grid gap-5 md:grid-cols-2">
                  {matchingProducts.map((p) => {
                    const prodWa = buildWhatsAppUrl(
                      buildProductInquiryWhatsAppMessage({
                        itemName: p.name,
                        brand: brand.name,
                      }),
                      state.shopCard.whatsappDigits
                    );
                    return (
                      <article
                        key={p.id}
                        className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
                      >
                        <div>
                          <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-slate-100 bg-slate-100">
                            <img
                              src={p.imageUrl || "/assets/media/desktop-computers.webp"}
                              alt={p.altText || p.name}
                              width={640}
                              height={400}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </div>
                          <div className="p-5 pb-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#c62828]">
                                {brand.name}
                              </span>
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                {p.stockStatus === "on_order"
                                  ? "Call to check"
                                  : p.stockStatus.replace(/_/g, " ")}
                              </span>
                            </div>
                            <h3 className="mt-2.5 font-display text-lg font-bold text-slate-900">
                              {p.name}
                            </h3>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                              {p.fullDescription || p.shortDescription}
                            </p>
                          </div>
                        </div>

                        <div className="mx-5 mb-5 mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                          <span className="text-xs font-bold text-slate-900">
                            {p.pricingMode === "call_for_price" || p.priceInr === null
                              ? "Call for latest price"
                              : `Rs. ${p.priceInr.toLocaleString("en-IN")}`}
                          </span>
                          <a
                            href={prodWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#15803d] px-4 text-xs font-bold text-white hover:bg-[#166534]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Get Quote</span>
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                {brand.name} Buyer FAQs
              </h2>
              {brandFaqs.map((f) => (
                <details key={f.id} open className="rounded-2xl border border-slate-200 bg-white p-5">
                  <summary className="cursor-pointer font-display text-base font-bold text-slate-900">
                    {f.question}
                  </summary>
                  <p className="mt-2 text-sm text-slate-600">{f.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter shopCard={state.shopCard} brands={state.brands} settings={state.settings} />
      <FloatingWhatsApp whatsappDigits={state.shopCard.whatsappDigits} />
    </>
  );
}

