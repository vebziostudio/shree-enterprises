"use client";

import React, { useEffect, useRef, useState } from "react";
import { ShieldCheck, Phone, MessageCircle, ChevronRight, ChevronLeft } from "lucide-react";
import type { HeroMediaItem, ShopCardConfig, TrustBadgeItem } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { trackConversionEvent } from "@/lib/analytics";
import { getValidTrustBadges } from "@/lib/media-scheduler";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { DigitalBusinessCard } from "@/components/home/DigitalBusinessCard";

interface HeroSectionProps {
  heroMedia: HeroMediaItem[];
  activeSeason: string;
  shopCard: ShopCardConfig;
  trustBadges: TrustBadgeItem[];
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#0b1220";
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function HeroSection({
  heroMedia,
  activeSeason,
  shopCard,
  trustBadges,
}: HeroSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);

  const sectionRef = useRef<HTMLElement | null>(null);
  const heroTextRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  // Check reduced motion and desktop viewport client-side (mobile never mounts <video>)
  useEffect(() => {
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqDesktop = window.matchMedia("(min-width: 768px)");

    const update = () => {
      setPrefersReduced(mqReduced.matches);
      setIsDesktop(mqDesktop.matches);
    };
    update();

    mqReduced.addEventListener("change", update);
    mqDesktop.addEventListener("change", update);
    return () => {
      mqReduced.removeEventListener("change", update);
      mqDesktop.removeEventListener("change", update);
    };
  }, []);

  // Pause hero video & rotation when scrolled off-screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      ([entry]) => setHeroVisible(entry.isIntersecting),
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Play or pause active video element cleanly when off-screen or reduced motion changes
  useEffect(() => {
    videoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (idx === activeIndex && heroVisible && !prefersReduced) {
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    });
  }, [activeIndex, heroVisible, prefersReduced]);

  // Keep hero copy immediately visible on initial paint for optimal LCP & Speed Index

  // Background rotation respecting reduced motion & visibility
  useEffect(() => {
    if (heroMedia.length <= 1 || prefersReduced || !heroVisible) return;
    const current = heroMedia[activeIndex];
    const duration = current?.mediaType === "video" ? 10500 : current?.displayDurationMs || 6500;
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % heroMedia.length);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [activeIndex, heroMedia, prefersReduced, heroVisible]);

  const activeSlide = heroMedia[activeIndex];
  const activeOverlayColor = activeSlide?.overlayColor || "#0b1220";
  const activeOverlayOpacity = activeSlide?.overlayOpacity ?? 25;

  const waHref = buildWhatsAppUrl(
    `Hello ${shopCard.businessName}, I found your website and would like to inquire about a computer, hardware, or software product.`,
    shopCard.whatsappDigits
  );

  const verifiedBadges = getValidTrustBadges(trustBadges);

  return (
    <section
      id="top"
      ref={sectionRef}
      aria-labelledby="hero-h1"
      className="relative min-h-[680px] overflow-hidden bg-[#0b1220] pt-28 pb-16 text-white sm:pt-32 sm:pb-20 lg:pt-36 lg:pb-24"
    >
      {/* Background Media Layer (Video / Image Slider + Configurable Paint Colour Tint) */}
      <div id="hero-bg-media-layer" className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        {heroMedia.map((item, idx) => {
          const isActive = idx === activeIndex;
          const transitionClass =
            item.transitionStyle === "slide"
              ? isActive
                ? "opacity-100 translate-x-0"
                : "opacity-0 translate-x-6"
              : isActive
                ? "opacity-100"
                : "opacity-0";

          const shouldMountVideo = item.mediaType === "video" && isDesktop && !prefersReduced;

          return (
            <div
              key={item.id}
              className={`absolute inset-0 transition-all duration-1000 ease-out ${transitionClass}`}
            >
              {shouldMountVideo ? (
                <video
                  ref={(el) => {
                    videoRefs.current[idx] = el;
                  }}
                  src={item.desktopUrl}
                  poster={item.posterUrl || undefined}
                  muted={item.videoMuted}
                  loop={item.videoLoop}
                  autoPlay={idx === activeIndex}
                  playsInline
                  preload={idx === 0 ? "auto" : "metadata"}
                  className="h-full w-full object-cover brightness-110 contrast-105"
                  style={{ objectPosition: item.focalPointDesktop || "center center" }}
                />
              ) : (
                <picture>
                  {item.mobileUrl && (
                    <source media="(max-width: 767px)" srcSet={item.mobileUrl} />
                  )}
                  <img
                    src={item.mediaType === "video" ? item.posterUrl : item.desktopUrl}
                    alt={item.altText}
                    width={1600}
                    height={900}
                    loading={idx === 0 ? "eager" : "lazy"}
                    fetchPriority={idx === 0 ? "high" : "auto"}
                    className={`h-full w-full object-cover brightness-110 contrast-105 ${
                      item.transitionStyle === "ken_burns" && isActive && !prefersReduced
                        ? "animate-ken-burns"
                        : ""
                    }`}
                    style={{ objectPosition: item.focalPointDesktop || "center center" }}
                  />
                </picture>
              )}
            </div>
          );
        })}

        {/* Admin-configurable Paint Colour / Tint Overlay */}
        <div
          className="absolute inset-0 transition-colors duration-700"
          style={{
            backgroundColor: hexToRgba(activeOverlayColor, activeOverlayOpacity / 100),
          }}
        />
        {/* Subtle edge readability gradient so foreground text & card stay crisp */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-transparent" />
      </div>

      {/* Main Grid */}
      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <div ref={heroTextRef} className="lg:col-span-7">
          <div
            data-hero-stagger
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#0b1220]/60 px-3.5 py-1.5 text-xs font-semibold text-slate-100 backdrop-blur-md"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <span>
              {shopCard.streetAddress}, {shopCard.city} {shopCard.postalCode}
            </span>
            {activeSeason !== "Default" && (
              <span className="rounded-full bg-[#c62828] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {activeSeason}
              </span>
            )}
          </div>

          <h1
            id="hero-h1"
            data-hero-stagger
            className="mt-5 font-display text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)] sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]"
          >
            Your Trusted IT Partner in{" "}
            <span className="bg-gradient-to-r from-[#f07832] via-[#f2c94c] to-[#f07832] bg-clip-text text-transparent">
              Kolhapur
            </span>
          </h1>

          <p
            id="hero-intro-answer"
            data-hero-stagger
            className="mt-5 max-w-2xl text-base leading-relaxed text-slate-100 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:text-lg"
          >
            Shree Enterprises is a trusted computer shop in Kolhapur, open since 2001 (25+ years)
            at 3rd Lane, Rajarampuri (416008). We stock 12 top brands in 4 groups: desktops,
            laptops, Wi-Fi gear, and genuine Microsoft or AVG keys—all with GST bills, India
            warranty, and fast quotes from Amit Gadgil.
          </p>

          {/* Two clean hero CTAs: Primary WhatsApp + Secondary Call Now */}
          <div data-hero-stagger className="mt-7 flex flex-wrap items-center gap-3.5">
            <MagneticButton
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackConversionEvent("whatsapp_click", { location: "hero_primary" })}
              className="btn-shimmer inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#15803d] px-6 py-3 text-base font-bold text-white shadow-lg shadow-emerald-950/40 hover:bg-[#166534]"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              <span>Chat on WhatsApp</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </MagneticButton>

            <MagneticButton
              href={`tel:${shopCard.phoneE164}`}
              onClick={() => trackConversionEvent("call_click", { location: "hero_secondary" })}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#c62828] px-6 py-3 text-base font-bold text-white shadow-lg shadow-red-950/40 hover:bg-[#a71f1f]"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>Call Now ({shopCard.phoneDisplay})</span>
            </MagneticButton>
          </div>

          {/* Verified Admin-Controlled Trust Badges & Buyer Guarantees near Hero CTAs */}
          <div data-hero-stagger className="mt-7 flex flex-wrap items-center gap-2.5">
            {verifiedBadges.map((badge) => (
              <span
                key={badge.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-950/50 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>{badge.label}</span>
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#0b1220]/65 px-3.5 py-1.5 text-xs font-semibold text-slate-100 backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>100% Genuine GST-Billed Guarantee</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#0b1220]/65 px-3.5 py-1.5 text-xs font-semibold text-slate-100 backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Official India Warranty &amp; Live Stock</span>
            </span>
          </div>
        </div>

        {/* Right Side: Official Digital Business Card */}
        <div className="lg:col-span-5">
          <DigitalBusinessCard shopCard={shopCard} />
        </div>
      </div>

      {/* Slider View Controls when multiple hero slides are active */}
      {heroMedia.length > 1 && (
        <div className="relative z-10 mx-auto mt-6 flex max-w-7xl flex-wrap items-center justify-center gap-3 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() =>
              setActiveIndex((prev) => (prev - 1 + heroMedia.length) % heroMedia.length)
            }
            aria-label="Previous hero slide"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border border-white/25 bg-[#0b1220]/65 text-white backdrop-blur-sm transition hover:bg-[#0b1220]/85"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1 rounded-full border border-white/20 bg-[#0b1220]/65 px-2.5 py-1 backdrop-blur-sm">
            {heroMedia.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Show slide ${idx + 1}: ${item.title}`}
                aria-current={idx === activeIndex ? "true" : undefined}
                className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center rounded-full"
              >
                <span
                  className={`block h-2.5 rounded-full transition-all ${
                    idx === activeIndex
                      ? "w-6 bg-[#f07832]"
                      : "w-2.5 bg-white/60 hover:bg-white/90"
                  }`}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveIndex((prev) => (prev + 1) % heroMedia.length)}
            aria-label="Next hero slide"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border border-white/25 bg-[#0b1220]/65 text-white backdrop-blur-sm transition hover:bg-[#0b1220]/85"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
