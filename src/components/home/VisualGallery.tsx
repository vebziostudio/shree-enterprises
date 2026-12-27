"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Maximize2, X, ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import type { GalleryItem } from "@/lib/types";
import { buildProductInquiryWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { trackConversionEvent } from "@/lib/analytics";
import { cleanWordExcerpt, toHeadingId } from "@/lib/sanitize";

const GALLERY_TABS = [
  { id: "all", label: "All" },
  { id: "computers", label: "Computers" },
  { id: "laptops", label: "Laptops" },
  { id: "hardware", label: "Hardware" },
  { id: "networking", label: "Networking" },
  { id: "software", label: "Software" },
] as const;

export function VisualGallery({
  items,
  whatsappDigits,
}: {
  items: GalleryItem[];
  whatsappDigits: string;
}) {
  const [filter, setFilter] = useState<string>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const activeItems = useMemo(
    () => items.filter((i) => i.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    [items]
  );

  const filtered = useMemo(
    () => (filter === "all" ? activeItems : activeItems.filter((i) => i.category === filter)),
    [activeItems, filter]
  );

  useEffect(() => {
    if (lightboxIndex === null) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + filtered.length) % filtered.length
        );
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, filtered.length]);

  const currentLightboxItem = lightboxIndex !== null ? filtered[lightboxIndex] : null;

  return (
    <section
      id="gallery"
      aria-labelledby="gallery-heading"
      className="bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c62828]">
            Store &amp; Product Gallery
          </p>
          <h2
            id="gallery-heading"
            className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
          >
            Inside the Store &amp; Product Showcase
          </h2>
          <p className="mt-2 text-base text-slate-600">
            Filter photos by product type. Click any photo to open a large view.
          </p>
        </div>

        <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="Gallery category filter">
          {GALLERY_TABS.map((tab) => {
            const active = tab.id === filter;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setFilter(tab.id);
                  setLightboxIndex(null);
                }}
                className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-xs font-bold transition-all sm:text-sm ${
                  active
                    ? "border-[#c62828] bg-[#c62828] text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[var(--bg-primary)] text-left shadow-xs transition-all hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                <Image
                  src={item.thumbnailUrl || item.imageUrl}
                  alt={item.altText}
                  width={720}
                  height={450}
                  loading="lazy"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {item.isDemo && (
                  <span className="absolute left-3 top-3 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Demo Photo
                  </span>
                )}
                <span className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className="p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#991b1b]">
                  {item.category}
                </span>
                <h3 id={toHeadingId(item.title, "gallery")} className="mt-1 font-display text-base font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {cleanWordExcerpt(item.caption, 110)}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {currentLightboxItem && lightboxIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="lightbox-modal-title"
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <div className="tricolor-bar" aria-hidden="true" />
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    {lightboxIndex + 1} / {filtered.length} · {currentLightboxItem.category}
                  </span>
                  <h3 id="lightbox-modal-title" className="font-display text-lg font-extrabold text-slate-900">
                    {currentLightboxItem.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label="Close lightbox"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="relative aspect-[16/10] w-full bg-slate-900">
                <Image
                  src={currentLightboxItem.imageUrl}
                  alt={currentLightboxItem.altText}
                  width={1280}
                  height={800}
                  sizes="90vw"
                  className="h-full w-full object-contain"
                />
                {filtered.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length)
                      }
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg hover:bg-white"
                    >
                      <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxIndex((lightboxIndex + 1) % filtered.length)}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg hover:bg-white"
                    >
                      <ChevronRight className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <p className="text-sm text-slate-700">{currentLightboxItem.caption}</p>
                <a
                  href={buildWhatsAppUrl(
                    buildProductInquiryWhatsAppMessage({
                      itemName: currentLightboxItem.title,
                      category: currentLightboxItem.category,
                    }),
                    whatsappDigits
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackConversionEvent("whatsapp_click", {
                      location: "gallery_lightbox",
                      item: currentLightboxItem.title,
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#15803d] px-4 text-sm font-bold text-white hover:bg-[#166534]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Inquire About This</span>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
