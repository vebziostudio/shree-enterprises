import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Check, MessageCircle, Phone } from "lucide-react";
import type { BrandRecord, CategoryRecord, FaqItem, ProductRecord, ShopCardConfig, SiteSettings } from "@/lib/types";
import { buildWhatsAppUrl, buildProductInquiryWhatsAppMessage } from "@/lib/whatsapp";
import {
  buildBreadcrumbJsonLd,
  buildCategoryOfferCatalogJsonLd,
  buildFaqJsonLd,
  buildLocalBusinessJsonLd,
  buildSpeakableJsonLd,
} from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

interface CategoryPageProps {
  category: CategoryRecord;
  questionH2: string;
  brands: BrandRecord[];
  products: ProductRecord[];
  faqs: FaqItem[];
  shopCard: ShopCardConfig;
  allBrands: BrandRecord[];
  settings: SiteSettings;
}

export function CategoryPageTemplate({
  category,
  questionH2,
  brands,
  products,
  faqs,
  shopCard,
  allBrands,
  settings,
}: CategoryPageProps) {
  const path = `/${category.slug}`;
  const waHref = buildWhatsAppUrl(
    buildProductInquiryWhatsAppMessage({
      itemName: category.name,
      category: category.name,
    }),
    shopCard.whatsappDigits
  );

  const schemas = [
    buildLocalBusinessJsonLd({ shopCard, settings, brands: allBrands }),
    buildCategoryOfferCatalogJsonLd(category, brands),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: category.name, path },
    ]),
    buildFaqJsonLd(faqs),
    buildSpeakableJsonLd(path, [".speakable-answer"]),
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <SiteHeader shopCard={shopCard} />

      <main id="main-content" className="pt-20">
        {/* Hero / Direct Answer Header */}
        <section className="bg-[#0b1220] py-14 text-white sm:py-18">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-7">
              <nav aria-label="Breadcrumb" className="text-xs text-slate-400">
                <Link href="/" className="hover:text-white">
                  Home
                </Link>{" "}
                / <span className="text-amber-300">{category.name}</span>
              </nav>

              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {category.headline}
              </h1>

              <h2 className="mt-5 font-display text-lg font-bold text-[#f07832]">
                {questionH2}
              </h2>
              <p className="speakable-answer mt-2 text-base leading-relaxed text-slate-200">
                {category.aeoIntroAnswer}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#15803d] px-6 text-sm font-bold text-white hover:bg-[#166534]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Check Stock &amp; Price on WhatsApp</span>
                </a>
                <a
                  href={`tel:${shopCard.phoneE164}`}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#c62828] px-6 text-sm font-bold text-white hover:bg-[#a71f1f]"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>Call {shopCard.phoneDisplay}</span>
                </a>
              </div>
            </div>

            <div className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-white/10 lg:col-span-5">
              <Image
                src={category.imageUrl}
                alt={category.headline}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-cover"
              />
            </div>
          </div>
        </section>

        {/* Products & Spec Comparison Table */}
        <section className="bg-[var(--bg-primary)] py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Available Configurations &amp; Product Lineup
            </h2>
            <p className="mt-2 text-sm text-slate-600">{settings.pricingPolicyText}</p>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {products.map((prod) => {
                const prodWa = buildWhatsAppUrl(
                  buildProductInquiryWhatsAppMessage({
                    itemName: prod.name,
                    brand: prod.brandSlug,
                    category: category.name,
                  }),
                  shopCard.whatsappDigits
                );
                return (
                  <article
                    key={prod.id}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
                  >
                    <div>
                      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-slate-100 bg-slate-100">
                        <img
                          src={prod.imageUrl || category.imageUrl}
                          alt={prod.altText || prod.name}
                          width={640}
                          height={400}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>

                      <div className="p-6 pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase text-[#c62828]">
                            {prod.brandSlug}
                          </span>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            {prod.stockStatus === "on_order"
                              ? "Call to check"
                              : prod.stockStatus.replace(/_/g, " ")}
                          </span>
                        </div>

                        <h3 className="mt-3 font-display text-xl font-extrabold text-slate-900">
                          {prod.name}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">
                          {prod.fullDescription || prod.shortDescription}
                        </p>

                        {Object.keys(prod.specs).length > 0 && (
                          <dl className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                            {Object.entries(prod.specs).map(([k, v]) => (
                              <div key={k} className="flex justify-between gap-4 py-1.5">
                                <dt className="font-bold text-slate-700">{k}</dt>
                                <dd className="text-right text-slate-600">{v}</dd>
                              </div>
                            ))}
                          </dl>
                        )}
                      </div>
                    </div>

                    <div className="mx-6 mb-6 mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <span className="text-xs font-bold text-slate-800">
                        {prod.pricingMode === "call_for_price" || prod.priceInr === null
                          ? "Call / WhatsApp for latest price"
                          : `Rs. ${prod.priceInr.toLocaleString("en-IN")}`}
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

            {/* Brands in this category */}
            <div className="mt-14">
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Partner Brands for {category.name}
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {brands.map((brand) => (
                  <Link
                    key={brand.slug}
                    href={`/brands/${brand.slug}`}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-[#c62828] hover:shadow-md"
                  >
                    <div>
                      <img
                        src={brand.logoUrl}
                        alt={`${brand.name} logo`}
                        width={120}
                        height={32}
                        loading="lazy"
                        className="h-8 w-auto object-contain"
                      />
                      <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
                        {brand.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">{brand.tagline}</p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#c62828]">
                      View {brand.name} Page <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Internal Links & FAQs */}
            <div className="mt-14 grid gap-8 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-8">
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  Common Questions About {category.name} in Kolhapur
                </h2>
                {faqs.map((f) => (
                  <details
                    key={f.id}
                    open
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <summary className="cursor-pointer font-display text-base font-bold text-slate-900">
                      {f.question}
                    </summary>
                    <p className="speakable-answer mt-2 text-sm leading-relaxed text-slate-600">
                      {f.answer}
                    </p>
                  </details>
                ))}
              </div>

              <aside className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-4">
                <h2 className="font-display text-lg font-extrabold text-slate-900">
                  Explore Related Pages
                </h2>
                <ul className="mt-4 space-y-2.5 text-sm font-semibold text-slate-700">
                  <li>
                    <Link href="/services/bulk-quotes-schools-offices-clinics" className="flex items-center gap-2 hover:text-[#c62828]">
                      <Check className="h-4 w-4 text-[#15803d]" />
                      Bulk Quotes for Offices &amp; Schools
                    </Link>
                  </li>
                  <li>
                    <Link href="/blog" className="flex items-center gap-2 hover:text-[#c62828]">
                      <Check className="h-4 w-4 text-[#15803d]" />
                      Kolhapur IT Buying Guides
                    </Link>
                  </li>
                  <li>
                    <Link href="/contact" className="flex items-center gap-2 hover:text-[#c62828]">
                      <Check className="h-4 w-4 text-[#15803d]" />
                      Visit Rajarampuri Store
                    </Link>
                  </li>
                </ul>
              </aside>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter shopCard={shopCard} brands={allBrands} settings={settings} />
      <FloatingWhatsApp whatsappDigits={shopCard.whatsappDigits} />
    </>
  );
}

