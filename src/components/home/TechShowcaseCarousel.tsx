"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";

function subscribeReducedMotion(callback: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play, MessageCircle } from "lucide-react";
import { buildProductInquiryWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { trackConversionEvent } from "@/lib/analytics";
import { toHeadingId } from "@/lib/sanitize";

interface ShowcaseSlide {
  id: string;
  title: string;
  description: string;
  image: string;
  alt: string;
  href: string;
  ctaLabel: string;
  brands: string;
}

const SHOWCASE_SLIDES: ShowcaseSlide[] = [
  {
    id: "desktops",
    title: "Desktop Computers",
    description:
      "We build home, study, GST billing, and office PCs. Trusted brands include Intel, Dell, HP, Lenovo, and Compaq.",
    image: "/assets/demo/demo-desktop-workstation.webp",
    alt: "Assembled desktop PC setup with monitor, keyboard, mouse, and speakers",
    href: "/computers-laptops-kolhapur",
    ctaLabel: "Explore Desktops & Laptops",
    brands: "Dell · HP · Lenovo · Intel",
  },
  {
    id: "laptops",
    title: "Laptops & Notebooks",
    description:
      "Pick student laptops, coding PCs, and work notebooks from Dell, HP, Lenovo, and Compaq with brand support.",
    image: "/assets/demo/demo-laptops-software.webp",
    alt: "Showroom display table with student and office laptops",
    href: "/computers-laptops-kolhapur",
    ctaLabel: "Explore Laptops",
    brands: "Dell · HP · Lenovo · Compaq",
  },
  {
    id: "hardware",
    title: "PC Parts & Upgrades",
    description:
      "Shop Intel chips, DDR RAM, fast NVMe SSDs, and clear BenQ screens to speed up your desktop.",
    image: "/assets/demo/demo-hardware-desk.webp",
    alt: "Store bench showing Intel CPUs, RAM sticks, NVMe SSD, and router",
    href: "/computer-hardware-peripherals-kolhapur",
    ctaLabel: "Explore Hardware",
    brands: "Intel · BenQ · Compaq",
  },
  {
    id: "networking",
    title: "Wi-Fi Routers & Switches",
    description:
      "Get strong Wi-Fi routers and fast gigabit switches from D-Link and Cisco Systems for homes and offices.",
    image: "/assets/demo/demo-networking-shelf.webp",
    alt: "Shelf stocked with Wi-Fi routers, gigabit switches, and LAN cables",
    href: "/networking-wifi-lan-kolhapur",
    ctaLabel: "Explore Networking",
    brands: "D-Link · Cisco Systems",
  },
  {
    id: "software",
    title: "Microsoft & AVG Software",
    description:
      "Buy licensed Microsoft Windows, Office packs, and AVG antivirus tools for homes, clinics, and shops.",
    image: "/assets/demo/demo-laptops-software.webp",
    alt: "Boxed Microsoft and AVG software packs next to office laptops",
    href: "/genuine-software-microsoft-office-kolhapur",
    ctaLabel: "Explore Software & Security",
    brands: "Microsoft · AVG Security",
  },
  {
    id: "consultation",
    title: "In-Store Help in Rajarampuri",
    description:
      "Meet Amit Gadgil in person at 3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur.",
    image: "/assets/demo/demo-store-interior.webp",
    alt: "Store desk and computer accessory display wall inside Rajarampuri shop",
    href: "/contact",
    ctaLabel: "Visit Store or Call",
    brands: "Shree Enterprises · Kolhapur",
  },
];

export function TechShowcaseCarousel({ whatsappDigits }: { whatsappDigits: string }) {
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (isPaused || isHovered || isFocused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [isPaused, isHovered, isFocused, reducedMotion]);

  const current = SHOWCASE_SLIDES[index];
  const prevSlide = () => setIndex((i) => (i - 1 + SHOWCASE_SLIDES.length) % SHOWCASE_SLIDES.length);
  const nextSlide = () => setIndex((i) => (i + 1) % SHOWCASE_SLIDES.length);

  const waHref = buildWhatsAppUrl(
    buildProductInquiryWhatsAppMessage({
      itemName: current.title,
      brand: current.brands,
    }),
    whatsappDigits
  );

  return (
    <section
      id="showcase"
      aria-labelledby="showcase-heading"
      className="bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#c62828]">
              Technology Showcase
            </p>
            <h2
              id="showcase-heading"
              className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
            >
              Explore Product Categories &amp; IT Solutions
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              aria-pressed={isPaused}
              aria-label={isPaused ? "Resume carousel autoplay" : "Pause carousel autoplay"}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {isPaused || reducedMotion ? (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Play</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Previous technology category"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="Next technology category"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Main Carousel Stage */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Technology categories"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onFocusCapture={() => setIsFocused(true)}
          onBlurCapture={() => setIsFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") prevSlide();
            if (e.key === "ArrowRight") nextSlide();
          }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const diff = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
            if (diff > 45) prevSlide();
            if (diff < -45) nextSlide();
            touchStartX.current = null;
          }}
          className="mt-8 overflow-hidden rounded-3xl border border-slate-200 bg-[#0b1220] text-white shadow-xl"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.id}
              initial={reducedMotion ? false : { opacity: 0.4, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0.4, x: -24 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              className="grid items-center lg:grid-cols-12"
            >
              <div className="relative aspect-[16/10] w-full bg-slate-900 lg:col-span-7 lg:aspect-[16/11]">
                <Image
                  src={current.image}
                  alt={current.alt}
                  width={960}
                  height={600}
                  loading="lazy"
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="p-6 sm:p-8 lg:col-span-5 lg:p-10">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-amber-300">
                  <span>{current.brands}</span>
                  <span>
                    {index + 1} / {SHOWCASE_SLIDES.length}
                  </span>
                </div>
                <h3 id={toHeadingId(current.title, "showcase")} className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
                  {current.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                  {current.description}
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href={current.href}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-white px-5 text-sm font-bold text-slate-900 hover:bg-slate-100"
                  >
                    {current.ctaLabel}
                  </Link>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackConversionEvent("whatsapp_click", {
                        location: "tech_showcase",
                        category: current.id,
                      })
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#15803d] px-5 text-sm font-bold text-white hover:bg-[#166534]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Ask on WhatsApp</span>
                  </a>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="flex gap-1 bg-slate-950 px-6 py-1">
            {SHOWCASE_SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show ${s.title}`}
                className="flex min-h-[28px] flex-1 items-center py-2"
              >
                <span
                  className={`block h-1.5 w-full overflow-hidden rounded-full bg-slate-800`}
                >
                  <span
                    className={`block h-full transition-all duration-300 ${
                      i === index ? "w-full bg-[#f07832]" : "w-0 bg-transparent"
                    }`}
                  />
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Thumbnail Rail (word-safe full short titles) */}
        <div
          className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
          role="tablist"
          aria-label="Technology category thumbnails"
        >
          {SHOWCASE_SLIDES.map((slide, i) => {
            const active = i === index;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setIndex(i)}
                className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                  active
                    ? "border-[#c62828] ring-2 ring-[#c62828]/30"
                    : "border-slate-200 opacity-80 hover:opacity-100"
                }`}
              >
                <div className="relative aspect-[16/10] w-full bg-slate-100">
                  <Image
                    src={slide.image}
                    alt={`${slide.title} showcase thumbnail`}
                    width={240}
                    height={150}
                    loading="lazy"
                    sizes="200px"
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="px-2.5 py-2 text-xs font-bold leading-snug text-slate-800">
                  {slide.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
