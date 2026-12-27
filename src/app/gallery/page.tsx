import type { Metadata } from "next";
import Link from "next/link";
import { readCmsState } from "@/lib/db";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { VisualGallery } from "@/components/home/VisualGallery";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

export const revalidate = 60;

export const metadata: Metadata = buildPageMetadata({
  title: "Store & IT Hardware Visual Gallery | Shree Enterprises",
  description:
    "Browse desktops, student laptops, Intel CPU/SSD upgrade benches, Cisco and D-Link networking racks, and licensed Microsoft and AVG software visuals in Kolhapur.",
  path: "/gallery",
});

export default async function GalleryPage() {
  const state = await readCmsState();
  const schemas = [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Gallery", path: "/gallery" },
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
              / <span className="text-amber-300">Gallery</span>
            </nav>
            <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-5xl">
              Shree Enterprises Visual Gallery
            </h1>
            <p className="speakable-answer mt-3 max-w-3xl text-base text-slate-200">
              Explore desktop workstations, student laptops, Intel internal upgrades, networking racks,
              and authorized software visuals available through our Rajarampuri, Kolhapur store.
            </p>
          </div>
        </section>

        <VisualGallery items={state.gallery} whatsappDigits={state.shopCard.whatsappDigits} />
      </main>

      <SiteFooter shopCard={state.shopCard} brands={state.brands} settings={state.settings} />
      <FloatingWhatsApp whatsappDigits={state.shopCard.whatsappDigits} />
    </>
  );
}

