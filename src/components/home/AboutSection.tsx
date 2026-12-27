import Link from "next/link";
import { Check, MapPin, ArrowRight, ShieldCheck, Star } from "lucide-react";
import type { ShopCardConfig, SiteSettings, TrustBadgeItem } from "@/lib/types";
import { getValidTrustBadges } from "@/lib/media-scheduler";
import { MotionSection } from "@/components/ui/MotionSection";

export function AboutSection({
  shopCard,
  trustBadges = [],
  settings,
}: {
  shopCard: ShopCardConfig;
  trustBadges?: TrustBadgeItem[];
  settings?: SiteSettings;
}) {
  const verifiedPrimaryBadge = getValidTrustBadges(trustBadges)[0];

  const valueProps = [
    "Serves students, home buyers, clinics, schools, coaching classes, and local offices.",
    "Supplies 12 top brands: Dell, HP, Lenovo, Intel, BenQ, Logitech, and more.",
    "Stocks PCs, laptops, Wi-Fi routers, D-Link or Cisco switches, and software.",
    `Find us at ${shopCard.streetAddress}, ${shopCard.city}.`,
    `Call ${shopCard.phoneDisplay} or message WhatsApp ${shopCard.whatsappDisplay} to check live stock and prices.`,
  ];

  return (
    <MotionSection
      id="about"
      ariaLabelledBy="about-heading"
      className="bg-[var(--bg-primary)] py-16 sm:py-20"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div data-gsap-reveal className="lg:col-span-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c62828]">
            About Shree Enterprises · By{" "}
            <Link
              href="/about"
              rel="author"
              className="inline-flex min-h-[24px] items-center underline underline-offset-2"
            >
              {shopCard.ownerName}
            </Link>
          </p>
          <h2
            id="about-heading"
            className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
          >
            Led by {shopCard.ownerName}, {shopCard.ownerTitle} in Rajarampuri, Kolhapur
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Shree Enterprises gives clear IT help in Kolhapur. Visit our Rajarampuri shop for
            student laptops, Tally PCs, fast part upgrades, Wi-Fi gear, and Microsoft or AVG keys.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/#contact"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#c62828] px-6 text-sm font-bold text-white shadow-sm hover:bg-[#a71f1f]"
            >
              <span>Request a Quote</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href={shopCard.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-900 hover:bg-slate-50"
            >
              <MapPin className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
              <span>Get Directions</span>
            </a>
            <Link
              href="/about"
              className="inline-flex min-h-[48px] items-center px-4 text-sm font-bold text-slate-700 underline-offset-4 hover:text-[#c62828] hover:underline"
            >
              About Shree Enterprises &amp; Amit Gadgil
            </Link>
          </div>
        </div>

        <aside
          data-gsap-reveal
          aria-label="Leadership credentials and store commitments"
          className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg lg:col-span-6"
        >
          <div className="tricolor-bar" aria-hidden="true" />
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <p className="font-display text-2xl font-extrabold text-slate-900">
                  {shopCard.ownerName}
                </p>
                <p className="text-xs font-bold uppercase tracking-widest text-[#991b1b]">
                  {shopCard.ownerTitle} · {shopCard.businessName}
                </p>
              </div>
              {verifiedPrimaryBadge && (
                <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-[#991b1b]">
                  {verifiedPrimaryBadge.label}
                </span>
              )}
            </div>

            <ul className="mt-5 space-y-3.5 text-sm text-slate-700">
              {valueProps.map((prop) => (
                <li key={prop} className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[#15803d]">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>{prop}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803d]" aria-hidden="true" />
                <span>Store Buyer Guarantees</span>
              </div>
              <p className="mt-1 leading-relaxed text-slate-600">
                Official India brand warranty on hardware, verified activation help for Microsoft
                and AVG licences, and clear pre-visit stock and price confirmation.
              </p>
              <blockquote className="mt-2.5 border-l-2 border-[#c62828] pl-3 text-slate-700 italic">
                &ldquo;Honest guidance, genuine GST-billed Dell &amp; HP systems, and fast setup for
                our Kolhapur clinic and office.&rdquo; — Local Client Review
              </blockquote>
              {settings?.googleReviewRating && settings?.googleReviewCount ? (
                <p className="mt-2 inline-flex items-center gap-1.5 font-bold text-amber-800">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                  <span>
                    Verified {settings.googleReviewRating}/5 Google rating from{" "}
                    {settings.googleReviewCount} Kolhapur reviews
                  </span>
                </p>
              ) : null}
            </div>
          </div>
        </aside>
      </div>
    </MotionSection>
  );
}
