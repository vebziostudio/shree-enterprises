import Link from "next/link";
import type { BrandRecord, ShopCardConfig, SiteSettings } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { CookieSettingsButton } from "@/components/layout/CookieSettingsButton";
import { TrackedAnchor } from "@/components/ui/TrackedLink";

interface SiteFooterProps {
  shopCard: ShopCardConfig;
  brands: BrandRecord[];
  settings: SiteSettings;
}

export function SiteFooter({ shopCard, brands, settings }: SiteFooterProps) {
  const waHref = buildWhatsAppUrl(
    `Hello ${shopCard.businessName}, I would like to inquire.`,
    shopCard.whatsappDigits
  );

  const socials = [
    { name: "Google Business Profile", url: settings.googleBusinessProfileUrl },
    { name: "Instagram", url: settings.socialLinks.instagram },
    { name: "Facebook", url: settings.socialLinks.facebook },
    { name: "LinkedIn", url: settings.socialLinks.linkedin },
    { name: "YouTube", url: settings.socialLinks.youtube },
  ].filter((s) => Boolean(s.url));

  return (
    <footer id="site-footer" className="bg-[#0b1220] text-slate-200">
      <div className="tricolor-bar" aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* NAP Consistency Block */}
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/icons/logo-mark.svg"
                alt="Shree Enterprises Kolhapur logo"
                width={36}
                height={36}
                loading="lazy"
                className="h-9 w-9 rounded-lg bg-white p-0.5"
              />
              <div>
                <p className="font-display text-lg font-extrabold tracking-tight text-white">
                  {shopCard.businessName}
                </p>
                <p className="text-xs font-medium text-slate-400">
                  {shopCard.ownerName} · {shopCard.ownerTitle}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              {shopCard.tagline}
            </p>
            <address className="mt-4 not-italic text-sm leading-relaxed text-slate-300">
              <strong className="block text-white">{shopCard.businessName}</strong>
              {shopCard.streetAddress}
              <br />
              {shopCard.city}, {shopCard.state} {shopCard.postalCode}
              <br />
              Phone:{" "}
              <TrackedAnchor
                href={`tel:${shopCard.phoneE164}`}
                eventName="call_click"
                eventParams={{ location: "footer" }}
                className="inline-flex min-h-[24px] items-center font-semibold text-white underline decoration-slate-600 underline-offset-2 hover:text-amber-300"
              >
                {shopCard.phoneDisplay}
              </TrackedAnchor>
              <br />
              WhatsApp:{" "}
              <TrackedAnchor
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                eventName="whatsapp_click"
                eventParams={{ location: "footer" }}
                className="inline-flex min-h-[24px] items-center font-semibold text-emerald-400 underline decoration-emerald-800 underline-offset-2 hover:text-emerald-300"
              >
                {shopCard.whatsappDisplay}
              </TrackedAnchor>
            </address>
          </div>

          {/* Quick Links & Categories */}
          <div>
            <h2 id="footer-solutions" className="font-display text-sm font-bold uppercase tracking-wider text-white">
              Solutions &amp; Pages
            </h2>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="/computers-laptops-kolhapur"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Computers &amp; Laptops in Kolhapur
                </Link>
              </li>
              <li>
                <Link
                  href="/computer-hardware-peripherals-kolhapur"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Hardware &amp; Peripherals
                </Link>
              </li>
              <li>
                <Link
                  href="/networking-wifi-lan-kolhapur"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Wi-Fi &amp; Office LAN Networking
                </Link>
              </li>
              <li>
                <Link
                  href="/genuine-software-microsoft-office-kolhapur"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Genuine Microsoft &amp; AVG Software
                </Link>
              </li>
              <li>
                <Link
                  href="/services/bulk-quotes-schools-offices-clinics"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Bulk Quotes (Schools, Offices, Clinics)
                </Link>
              </li>
              <li>
                <Link
                  href="/blog"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Kolhapur IT Buying Guides
                </Link>
              </li>
            </ul>
          </div>

          {/* 12 Partner Brands */}
          <div>
            <h2 id="footer-brands" className="font-display text-sm font-bold uppercase tracking-wider text-white">
              12 Partner Brands
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
              {brands
                .filter((b) => b.isActive)
                .map((brand) => (
                  <li key={brand.slug}>
                    <Link
                      href={`/brands/${brand.slug}`}
                      className="inline-flex min-h-[24px] min-w-[24px] items-center text-slate-300 transition-colors hover:text-white"
                    >
                      {brand.name}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>

          {/* Store Quick Links & Legal */}
          <div>
            <h2 id="footer-policies" className="font-display text-sm font-bold uppercase tracking-wider text-white">
              Company &amp; Policies
            </h2>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="/about"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  About Amit Gadgil &amp; Store
                </Link>
              </li>
              <li>
                <Link
                  href="/gallery"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Visual Showcase Gallery
                </Link>
              </li>
              <li>
                <Link
                  href="/faq"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Buyer FAQs
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Contact &amp; Directions
                </Link>
              </li>
              <li>
                <TrackedAnchor
                  href="/api/vcard"
                  download="Shree-Enterprises-Amit-Gadgil.vcf"
                  eventName="vcard_download"
                  eventParams={{ location: "footer" }}
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Download Contact (.vcf)
                </TrackedAnchor>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="inline-flex min-h-[24px] items-center text-slate-300 hover:text-white"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <CookieSettingsButton />
              </li>
            </ul>

            {socials.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Connect
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {socials.map((s) => (
                    <TrackedAnchor
                      key={s.name}
                      href={s.url!}
                      target="_blank"
                      rel="noopener noreferrer"
                      eventName="social_click"
                      eventParams={{ network: s.name, location: "footer" }}
                      className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
                    >
                      {s.name}
                    </TrackedAnchor>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p suppressHydrationWarning>
            © {new Date().getFullYear()} {shopCard.businessName}, {shopCard.city}. All rights reserved.
          </p>
          <p className="flex flex-wrap items-center gap-x-1">
            <span>Servicing</span>
            <Link
              href="/areas/rajarampuri"
              className="inline-flex min-h-[24px] items-center underline hover:text-white"
            >
              Rajarampuri
            </Link>
            <span>,</span>
            <Link
              href="/areas/shahupuri"
              className="inline-flex min-h-[24px] items-center underline hover:text-white"
            >
              Shahupuri
            </Link>
            <span>,</span>
            <Link
              href="/areas/tarabai-park"
              className="inline-flex min-h-[24px] items-center underline hover:text-white"
            >
              Tarabai Park
            </Link>
            <span>&amp;</span>
            <Link
              href="/areas/kolhapur"
              className="inline-flex min-h-[24px] items-center underline hover:text-white"
            >
              all of Kolhapur
            </Link>
            <span>.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}

