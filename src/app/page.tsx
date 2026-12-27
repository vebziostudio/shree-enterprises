import type { Metadata } from "next";
import { readCmsState } from "@/lib/db";
import { resolveActiveHeroMedia } from "@/lib/media-scheduler";
import { refreshSignedMediaUrl } from "@/lib/storage";
import { buildPageMetadata, resolveLastUpdatedIso } from "@/lib/seo";
import { AnnouncementBanner } from "@/components/layout/AnnouncementBanner";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HeroSection } from "@/components/home/HeroSection";
import { TrustBar } from "@/components/home/TrustBar";
import { FeatureStrip } from "@/components/home/FeatureStrip";
import { CategoryOfferings } from "@/components/home/CategoryOfferings";
import { FeaturedProductsSection } from "@/components/home/FeaturedProductsSection";
import { QuickQuoteFinder } from "@/components/home/QuickQuoteFinder";
import { TechShowcaseCarousel } from "@/components/home/TechShowcaseCarousel";
import { BrandPartnersGrid } from "@/components/home/BrandPartnersGrid";
import { VisualGallery } from "@/components/home/VisualGallery";
import { AboutSection } from "@/components/home/AboutSection";
import { LocalCallout } from "@/components/home/LocalCallout";
import { FaqSection } from "@/components/home/FaqSection";
import { ContactMapSection } from "@/components/home/ContactMapSection";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const state = await readCmsState();
  const override = state.pageSeo.find((p) => p.routePath === "/");
  return buildPageMetadata({
    title: override?.seoTitle || "Shree Enterprises Kolhapur | Computers, Hardware & IT",
    description:
      override?.metaDescription ||
      "Shree Enterprises in Rajarampuri, Kolhapur offers Dell, HP & Lenovo laptops, desktops, Intel hardware, D-Link/Cisco LAN, and genuine Microsoft & AVG software.",
    path: "/",
    ogImage: override?.ogImageUrl || undefined,
  });
}

const TOC_ITEMS = [
  { href: "#offerings", label: "What We Offer" },
  { href: "#products", label: "Products" },
  { href: "#quote-finder", label: "How to Get a Quote" },
  { href: "#showcase", label: "Product Showcase" },
  { href: "#brands", label: "12 Brands" },
  { href: "#gallery", label: "Store Gallery" },
  { href: "#about", label: "About Shree Enterprises" },
  { href: "#faq", label: "Buyer FAQs" },
  { href: "#contact", label: "Contact & Map" },
];

export default async function HomePage() {
  const state = await readCmsState();
  const { activeSeason, items: heroMediaRaw } = resolveActiveHeroMedia(state.heroMedia);
  const heroMedia = heroMediaRaw.map((m) => ({
    ...m,
    desktopUrl: refreshSignedMediaUrl(m.desktopUrl),
    mobileUrl: m.mobileUrl ? refreshSignedMediaUrl(m.mobileUrl) : m.mobileUrl,
    posterUrl: m.posterUrl ? refreshSignedMediaUrl(m.posterUrl) : m.posterUrl,
  }));
  const products = state.products.map((p) => ({
    ...p,
    imageUrl: refreshSignedMediaUrl(p.imageUrl),
  }));
  const gallery = state.gallery.map((g) => ({
    ...g,
    imageUrl: refreshSignedMediaUrl(g.imageUrl),
    thumbnailUrl: refreshSignedMediaUrl(g.thumbnailUrl),
  }));
  const homeFaqs = state.faqs.filter((f) => f.isActive && f.pageScope === "home");
  const lastUpdatedIso = resolveLastUpdatedIso({
    shopCard: state.shopCard,
    settings: state.settings,
    faqs: homeFaqs,
  });

  return (
    <>
      <div className="print-only-header mb-6 hidden items-center justify-between border-b-2 border-slate-900 pb-4">
        <div>
          <p className="font-display text-2xl font-extrabold">{state.shopCard.businessName}</p>
          <p className="text-sm">{state.shopCard.tagline}</p>
        </div>
        <div className="text-right text-sm">
          <p className="font-bold">
            {state.shopCard.phoneDisplay} · {state.shopCard.whatsappDisplay}
          </p>
          <p>
            {state.shopCard.streetAddress}, {state.shopCard.city}
          </p>
        </div>
      </div>

      <AnnouncementBanner announcements={state.announcements} />
      <SiteHeader shopCard={state.shopCard} transparentOverHero />

      <main id="main-content">
        <HeroSection
          heroMedia={heroMedia}
          activeSeason={activeSeason}
          shopCard={state.shopCard}
          trustBadges={state.trustBadges}
        />

        <nav
          aria-label="On this page"
          className="no-print border-b border-slate-200 bg-white/90 py-2.5"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-1.5 px-4 text-xs font-semibold text-slate-600 sm:px-6 lg:px-8">
            <span className="font-bold uppercase tracking-wider text-slate-900">Quick Jump:</span>
            {TOC_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[28px] items-center py-1 text-slate-700 underline-offset-4 hover:text-[#c62828] hover:underline"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>

        <TrustBar counters={state.settings.trustCounters} />
        <FeatureStrip />
        <CategoryOfferings categories={state.categories} />
        <FeaturedProductsSection
          products={products}
          categories={state.categories}
          whatsappDigits={state.shopCard.whatsappDigits}
        />
        <QuickQuoteFinder whatsappDigits={state.shopCard.whatsappDigits} />
        <TechShowcaseCarousel whatsappDigits={state.shopCard.whatsappDigits} />
        <BrandPartnersGrid brands={state.brands} whatsappDigits={state.shopCard.whatsappDigits} />
        <VisualGallery items={gallery} whatsappDigits={state.shopCard.whatsappDigits} />
        <AboutSection
          shopCard={state.shopCard}
          trustBadges={state.trustBadges}
          settings={state.settings}
        />
        <LocalCallout whatsappDigits={state.shopCard.whatsappDigits} />
        <FaqSection
          faqs={homeFaqs}
          brands={state.brands}
          shopCard={state.shopCard}
          lastUpdatedIso={lastUpdatedIso}
        />
        <ContactMapSection shopCard={state.shopCard} />
      </main>

      <SiteFooter shopCard={state.shopCard} brands={state.brands} settings={state.settings} />
      <FloatingWhatsApp whatsappDigits={state.shopCard.whatsappDigits} />
    </>
  );
}
