"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Printer, X, ArrowRight, ShieldCheck, MessageCircle } from "lucide-react";
import type { BrandRecord } from "@/lib/types";
import { buildProductInquiryWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { trackConversionEvent } from "@/lib/analytics";
import { cleanWordExcerpt, toHeadingId } from "@/lib/sanitize";

const BRAND_FILTERS = [
  { id: "all", label: "All 12 Brands" },
  { id: "computers", label: "Computers and Laptops" },
  { id: "hardware", label: "Hardware and Peripherals" },
  { id: "networking", label: "Networking" },
  { id: "software", label: "Software and Security" },
] as const;

export function BrandPartnersGrid({
  brands,
  whatsappDigits,
}: {
  brands: BrandRecord[];
  whatsappDigits: string;
}) {
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);

  const activeBrands = useMemo(
    () => brands.filter((b) => b.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    [brands]
  );

  const filteredBrands = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeBrands.filter((brand) => {
      const catOk = filter === "all" || (brand.categories as string[]).includes(filter);
      if (!catOk) return false;
      if (!q) return true;
      return [
        brand.name,
        brand.tagline,
        brand.isAuthorizationVerified ? brand.badge || "" : "",
        ...brand.productTypes,
        ...brand.keywords,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [activeBrands, filter, query]);

  const handlePrint = () => {
    trackConversionEvent("brochure_print", { location: "brands_section" });
    window.print();
  };

  return (
    <section
      id="brands"
      aria-labelledby="brands-heading"
      className="bg-[var(--bg-primary)] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#c62828]">
              12 Trusted Global Brands
            </p>
            <h2
              id="brands-heading"
              className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
            >
              Technology Partners We Deal With
            </h2>
            <p className="mt-2 text-base text-slate-600">
              Filter all 12 hardware, network, and software partners below. Click any brand to view
              products and store help.
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="no-print inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 shadow-sm hover:bg-slate-50"
          >
            <Printer className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
            <span>Print Brochure (PDF)</span>
          </button>
        </div>

        {/* Brand Logo Marquee Strip */}
        <div className="group no-print mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white py-4 shadow-xs">
          <div className="flex w-max animate-marquee items-center gap-10 px-6">
            {[...activeBrands, ...activeBrands].map((b, idx) => (
              <Link
                key={`${b.slug}-${idx}`}
                href={`/brands/${b.slug}`}
                aria-label={`Explore ${b.name} products at Shree Enterprises`}
                className="flex shrink-0 items-center gap-2 opacity-75 grayscale transition-all hover:opacity-100 hover:grayscale-0"
              >
                <img
                  src={b.logoUrl}
                  alt={`${b.name} logo`}
                  width={104}
                  height={32}
                  loading="lazy"
                  className="h-7 w-auto object-contain"
                />
              </Link>
            ))}
          </div>
        </div>

        {/* Filter Pills + Search */}
        <div className="no-print mt-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter brands by category">
            {BRAND_FILTERS.map((f) => {
              const active = f.id === filter;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.id)}
                  className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-xs font-bold transition-all sm:text-sm ${
                    active
                      ? "border-[#0f172a] bg-[#0f172a] text-white shadow-sm"
                      : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-80">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="brand-search-input" className="sr-only">
              Search partner brands or product types
            </label>
            <input
              id="brand-search-input"
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brand, router, antivirus..."
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  searchRef.current?.focus();
                }}
                aria-label="Clear brand search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <p className="mt-4 text-xs font-semibold text-slate-600" aria-live="polite">
          Showing {filteredBrands.length} of {activeBrands.length} partner brands
        </p>

        {filteredBrands.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h3 id="no-matching-brand-found" className="font-display text-lg font-bold text-slate-900">
              No matching brand found
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Reset your search or ask Amit Gadgil directly on WhatsApp for specific models.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setQuery("");
                }}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#0f172a] px-5 text-sm font-bold text-white"
              >
                Show All 12 Brands
              </button>
            </div>
          </div>
        ) : (
          <motion.div
            id="brands-grid"
            layout
            className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            <AnimatePresence initial={false}>
              {filteredBrands.map((brand) => {
                const waHref = buildWhatsAppUrl(
                  buildProductInquiryWhatsAppMessage({
                    itemName: `${brand.name} products`,
                    brand: brand.name,
                  }),
                  whatsappDigits
                );

                return (
                  <motion.article
                    key={brand.slug}
                    layout
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.25 }}
                    className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-lg"
                  >
                    <div className="flex h-16 items-center justify-between rounded-xl bg-slate-50 px-4">
                      <img
                        src={brand.logoUrl}
                        alt={`${brand.name} logo`}
                        width={128}
                        height={40}
                        loading="lazy"
                        className="h-9 w-auto max-w-[130px] object-contain grayscale transition-all duration-300 group-hover:grayscale-0"
                      />
                      {brand.isAuthorizationVerified && brand.badge && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-extrabold text-[#991b1b]">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          {brand.badge}
                        </span>
                      )}
                    </div>

                    <h3
                      id={toHeadingId(brand.name, "brand")}
                      className="mt-4 font-display text-lg font-extrabold text-slate-900"
                    >
                      {brand.name}
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-[#b91c1c]">{brand.tagline}</p>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600">
                      {cleanWordExcerpt(brand.description, 115)}
                    </p>

                    <div className="no-print mt-5 flex items-center gap-2 border-t border-slate-100 pt-3">
                      <Link
                        href={`/brands/${brand.slug}`}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 transition-colors hover:border-[#0f172a] hover:bg-[#0f172a] hover:text-white"
                      >
                        Explore {brand.name}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Inquire about ${brand.name} on WhatsApp`}
                        onClick={() =>
                          trackConversionEvent("whatsapp_click", {
                            location: "brand_card",
                            brand: brand.slug,
                          })
                        }
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#15803d] px-3 text-xs font-bold text-white hover:bg-[#166534]"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </section>
  );
}
