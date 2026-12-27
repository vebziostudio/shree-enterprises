import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, MessageCircle, Phone, ArrowRight } from "lucide-react";
import { KOLHAPUR_LOCALITIES } from "@/data/guides";
import { readCmsState } from "@/lib/db";
import {
  buildBreadcrumbJsonLd,
  buildLocalBusinessJsonLd,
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
  return KOLHAPUR_LOCALITIES.map((l) => ({ locality: l.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locality: string }>;
}): Promise<Metadata> {
  const { locality } = await params;
  const area = KOLHAPUR_LOCALITIES.find((l) => l.slug === locality);
  if (!area) return {};
  return buildPageMetadata({
    title: area.seoTitle,
    description: area.metaDescription,
    path: `/areas/${area.slug}`,
  });
}

export default async function LocalityPage({
  params,
}: {
  params: Promise<{ locality: string }>;
}) {
  const { locality } = await params;
  const area = KOLHAPUR_LOCALITIES.find((l) => l.slug === locality);
  if (!area) notFound();

  const state = await readCmsState();
  const waHref = buildWhatsAppUrl(
    `Hello Shree Enterprises, I am contacting from ${area.name} regarding an IT product inquiry.`,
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
      { name: area.name, path: `/areas/${area.slug}` },
    ]),
    buildSpeakableJsonLd(`/areas/${area.slug}`, [".speakable-answer"]),
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <SiteHeader shopCard={state.shopCard} />

      <main id="main-content" className="pt-20">
        <section className="bg-[#0b1220] py-14 text-white">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>Serving {area.name}</span>
            </p>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-5xl">
              {area.title}
            </h1>
            <h2 className="mt-5 font-display text-lg font-bold text-[#f07832]">
              Where can buyers in {area.name} get genuine laptops, hardware &amp; software?
            </h2>
            <p className="speakable-answer mt-2 text-base leading-relaxed text-slate-200">
              {area.summary} Visit Shree Enterprises at {state.shopCard.streetAddress},{" "}
              {state.shopCard.city} {state.shopCard.postalCode}, or contact Business Head{" "}
              {state.shopCard.ownerName} at {state.shopCard.phoneDisplay} for genuine 12-brand IT
              equipment.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#15803d] px-6 text-sm font-bold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp Store</span>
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

        <section className="bg-[var(--bg-primary)] py-14">
          <div className="mx-auto max-w-5xl space-y-8 px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                IT Supply &amp; Support for {area.name}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-700">{area.localContext}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {state.categories.map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/${cat.slug}`}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 font-display text-base font-bold text-slate-900 hover:border-[#c62828]"
                >
                  <span>{cat.name}</span>
                  <ArrowRight className="h-4 w-4 text-[#c62828]" />
                </Link>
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

