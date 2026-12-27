"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Phone, MessageCircle, X } from "lucide-react";
import type { ShopCardConfig } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { trackConversionEvent } from "@/lib/analytics";

interface SiteHeaderProps {
  shopCard: ShopCardConfig;
  transparentOverHero?: boolean;
}

const NAV_LINKS = [
  { label: "Products", href: "/#offerings" },
  { label: "Brands", href: "/#brands" },
  { label: "Gallery", href: "/#gallery" },
  { label: "About", href: "/#about" },
  { label: "FAQ", href: "/#faq" },
  { label: "Contact", href: "/#contact" },
];

export function SiteHeader({ shopCard, transparentOverHero = false }: SiteHeaderProps) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(!transparentOverHero);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!transparentOverHero) return;

    const syncHeaderState = () => {
      const heroEl = document.getElementById("top");
      const heroBottom = heroEl ? heroEl.getBoundingClientRect().bottom : 0;
      const pastHeroTop = window.scrollY > 36 || document.documentElement.scrollTop > 36;
      const scrolledBelowHero = heroEl ? heroBottom <= 96 : false;
      setScrolled(pastHeroTop || scrolledBelowHero);
    };

    const raf = window.requestAnimationFrame(syncHeaderState);
    const t1 = window.setTimeout(syncHeaderState, 120);
    const t2 = window.setTimeout(syncHeaderState, 350);

    window.addEventListener("scroll", syncHeaderState, { passive: true });
    window.addEventListener("hashchange", syncHeaderState);

    const heroEl = document.getElementById("top");
    let observer: IntersectionObserver | null = null;
    if (heroEl && "IntersectionObserver" in window) {
      observer = new IntersectionObserver(syncHeaderState, {
        threshold: [0, 0.1, 0.9],
      });
      observer.observe(heroEl);
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("scroll", syncHeaderState);
      window.removeEventListener("hashchange", syncHeaderState);
      observer?.disconnect();
    };
  }, [transparentOverHero, pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const waHref = buildWhatsAppUrl(
    `Hello ${shopCard.businessName}, I found your website and would like to inquire.`,
    shopCard.whatsappDigits
  );

  const isTransparent = transparentOverHero && !scrolled && !menuOpen;

  return (
    <>
      <header
        data-header-mode={isTransparent ? "dark-hero" : "solid-light"}
        className={`fixed inset-x-0 top-0 z-50 transition-shadow duration-200 ${
          isTransparent
            ? "border-b border-white/10 bg-[#0b1220]/88 text-white backdrop-blur-md"
            : "border-b border-slate-200/80 bg-white/95 text-slate-900 shadow-sm backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex min-h-[44px] items-center gap-2.5 rounded-lg pr-2 transition-opacity hover:opacity-90"
            aria-label="Shree Enterprises Home"
          >
            <img
              src="/assets/icons/logo-mark.svg"
              alt="Shree Enterprises logo"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-lg bg-white/95 p-0.5 shadow-sm"
            />
            <span className="flex flex-col leading-none">
              <span className="font-display text-base font-extrabold tracking-tight sm:text-lg">
                SHREE
              </span>
              <span
                className={`text-[10px] font-bold tracking-[0.22em] ${
                  isTransparent ? "text-slate-300" : "text-slate-600"
                }`}
              >
                ENTERPRISES
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() =>
                  trackConversionEvent("nav_click", {
                    location: "header_desktop",
                    label: item.label,
                    href: item.href,
                  })
                }
                className={`inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold ${
                  isTransparent
                    ? "text-slate-100 hover:bg-white/10 hover:text-white"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <a
              href={`tel:${shopCard.phoneE164}`}
              onClick={() => trackConversionEvent("call_click", { location: "header" })}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold ${
                isTransparent
                  ? "border-white/30 bg-white/10 text-white hover:bg-white/20"
                  : "border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
              }`}
            >
              <Phone className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
              <span>Call</span>
            </a>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackConversionEvent("whatsapp_click", { location: "header" })}
              className="btn-shimmer relative inline-flex min-h-[44px] items-center gap-2 overflow-hidden rounded-xl bg-[#15803d] px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#166534]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-fullscreen-menu"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border lg:hidden ${
              isTransparent
                ? "border-white/30 bg-white/10 text-white"
                : "border-slate-300 bg-white text-slate-900"
            }`}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="tricolor-bar" aria-hidden="true" />
      </header>

      {/* Full-Screen Mobile Menu (Section 4.1) */}
      {menuOpen && (
        <div
          id="mobile-fullscreen-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className="fixed inset-0 z-[80] flex flex-col justify-between bg-[#0b1220] px-6 py-6 text-white lg:hidden"
        >
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/icons/logo-mark.svg"
                  alt="Shree Enterprises logo"
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-lg bg-white p-0.5"
                />
                <span className="font-display text-lg font-bold tracking-tight">
                  SHREE ENTERPRISES
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="mt-6 flex flex-col gap-1.5" aria-label="Mobile primary links">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    trackConversionEvent("nav_click", {
                      location: "header_mobile",
                      label: item.label,
                      href: item.href,
                    });
                    setMenuOpen(false);
                  }}
                  className="flex min-h-[48px] items-center justify-between rounded-xl px-4 text-lg font-semibold text-slate-100 transition-colors hover:bg-slate-800"
                >
                  <span>{item.label}</span>
                  <span className="text-slate-500">→</span>
                </Link>
              ))}
              <Link
                href="/services/bulk-quotes-schools-offices-clinics"
                onClick={() => {
                  trackConversionEvent("nav_click", {
                    location: "header_mobile",
                    label: "Bulk Quotes",
                    href: "/services/bulk-quotes-schools-offices-clinics",
                  });
                  setMenuOpen(false);
                }}
                className="flex min-h-[48px] items-center justify-between rounded-xl px-4 text-lg font-semibold text-amber-300 transition-colors hover:bg-slate-800"
              >
                <span>Bulk Quotes (Schools & Offices)</span>
                <span>→</span>
              </Link>
            </nav>
          </div>

          <div className="grid gap-3 border-t border-slate-800 pt-5">
            <a
              href={`tel:${shopCard.phoneE164}`}
              onClick={() => trackConversionEvent("call_click", { location: "mobile_menu" })}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#c62828] px-5 text-base font-semibold text-white"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              Call {shopCard.phoneDisplay}
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackConversionEvent("whatsapp_click", { location: "mobile_menu" })}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#15803d] px-5 text-base font-semibold text-white"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              WhatsApp {shopCard.whatsappDisplay}
            </a>
          </div>
        </div>
      )}
    </>
  );
}

