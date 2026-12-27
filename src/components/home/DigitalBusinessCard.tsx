"use client";

import React, { useRef, useState } from "react";
import {
  MapPin,
  Phone,
  Mail,
  Globe,
  Download,
  Share2,
  RotateCw,
  MessageCircle,
  Clock,
} from "lucide-react";
import type { ShopCardConfig } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { trackConversionEvent } from "@/lib/analytics";
import { useToast } from "@/components/ui/ToastProvider";

export function DigitalBusinessCard({ shopCard }: { shopCard: ShopCardConfig }) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const { showToast } = useToast();

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 10;
    const rx = (0.5 - py) * 10;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100 });
  };

  const resetTilt = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const handleShare = async () => {
    trackConversionEvent("shop_card_share", { method: "web_share_or_copy" });
    const shareText = `${shopCard.businessName} — ${shopCard.ownerName} (${shopCard.ownerTitle})\n${shopCard.streetAddress}, ${shopCard.city} ${shopCard.postalCode}\nPhone: ${shopCard.phoneDisplay} | WhatsApp: ${shopCard.whatsappDisplay}`;
    const shareUrl = shopCard.websiteUrl || window.location.origin;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${shopCard.businessName} — Official Shop Card`,
          text: shareText,
          url: shareUrl,
        });
        showToast("Shop card shared");
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      showToast("Shop card link & details copied to clipboard");
    } catch {
      showToast("Copy link: " + shareUrl, "info");
    }
  };

  const waHref = buildWhatsAppUrl(
    `Hello ${shopCard.businessName}, I saved your digital shop card and would like to inquire.`,
    shopCard.whatsappDigits
  );

  const formattedHours = shopCard.openingHours
    ? shopCard.openingHours
        .slice(0, 2)
        .map((h) => `${h.day.slice(0, 3)}: ${h.closed ? "Closed" : `${h.open}–${h.close}`}`)
        .join(" · ")
    : shopCard.openingHoursNote;

  return (
    <aside
      aria-label="Official Digital Business Card"
      className="w-full max-w-md scroll-mt-24 justify-self-center lg:justify-self-end"
    >
      <div
        ref={stageRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={resetTilt}
        className="perspective-1200"
      >
        <div
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${flipped ? 180 + tilt.ry : tilt.ry}deg)`,
          }}
          className="preserve-3d relative min-h-[420px] w-full transition-transform duration-700 ease-out"
        >
          {/* FRONT FACE */}
          <div
            aria-hidden={flipped}
            inert={flipped || undefined}
            className={`backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-white text-slate-900 shadow-2xl ${
              flipped ? "pointer-events-none z-0" : "pointer-events-auto z-20"
            }`}
          >
            <div
              aria-hidden="true"
              style={{
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.45), transparent 55%)`,
              }}
              className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-200"
            />

            <div className="relative bg-[#0f172a] px-6 py-5 text-white">
              <div
                aria-hidden="true"
                style={{
                  backgroundImage: "url('/assets/icons/logo-mark.svg')",
                  backgroundSize: "contain",
                  backgroundRepeat: "no-repeat",
                }}
                className="pointer-events-none absolute -right-3 -top-3 h-[82px] w-[82px] opacity-10"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-amber-300">
                  Official Digital Business Card
                </span>
                <span className="text-xs font-bold tracking-wider text-slate-300">
                  {shopCard.businessName.toUpperCase()}
                </span>
              </div>
              <p className="mt-3 font-display text-2xl font-extrabold tracking-tight">
                {shopCard.ownerName}
              </p>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-300">
                {shopCard.ownerTitle} · {shopCard.businessName}
              </p>
            </div>

            <div className="tricolor-bar" aria-hidden="true" />

            <div className="flex-1 space-y-1.5 px-6 py-3.5 text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#c62828]" aria-hidden="true" />
                <a
                  href={shopCard.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackConversionEvent("directions_click", { location: "shop_card" })}
                  className="inline-flex min-h-[24px] items-center font-medium text-slate-700 hover:text-[#c62828] hover:underline"
                >
                  {shopCard.streetAddress}, {shopCard.city} {shopCard.postalCode}
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#c62828]" aria-hidden="true" />
                <a
                  href={`tel:${shopCard.phoneE164}`}
                  onClick={() => trackConversionEvent("call_click", { location: "shop_card" })}
                  className="inline-flex min-h-[24px] items-center font-semibold text-slate-900 hover:text-[#c62828]"
                >
                  {shopCard.phoneDisplay}
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <MessageCircle className="h-4 w-4 shrink-0 text-[#15803d]" aria-hidden="true" />
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackConversionEvent("whatsapp_click", { location: "shop_card" })}
                  className="inline-flex min-h-[24px] items-center font-semibold text-[#15803d] hover:underline"
                >
                  {shopCard.whatsappDisplay} (WhatsApp)
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#c62828]" aria-hidden="true" />
                <a
                  href={`mailto:${shopCard.email}`}
                  className="inline-flex min-h-[24px] items-center break-all font-medium text-slate-700 hover:text-[#c62828]"
                >
                  {shopCard.email}
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 shrink-0 text-[#c62828]" aria-hidden="true" />
                <a
                  href={shopCard.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[24px] items-center break-all font-medium text-slate-700 hover:text-[#c62828]"
                >
                  {shopCard.websiteUrl.replace(/^https?:\/\//, "")}
                </a>
              </div>
            </div>

            {/* Primary Save Contact action + Secondary Share/Flip links */}
            <div className="relative z-10 border-t border-slate-200 bg-slate-50 px-4 py-3">
              <a
                href="/api/vcard"
                download="Shree-Enterprises-Amit-Gadgil.vcf"
                onClick={() => trackConversionEvent("vcard_download", { location: "shop_card" })}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f172a] px-4 text-sm font-bold text-white transition-colors hover:bg-slate-800"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Save Contact (.vcf)</span>
              </a>

              <div className="mt-2 flex items-center justify-between px-1 text-xs font-semibold text-slate-600">
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 hover:bg-slate-200/70 hover:text-slate-900"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Share Shop Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    trackConversionEvent("qr_flip", { face: "back", location: "shop_card" });
                    setFlipped(true);
                  }}
                  aria-label="Flip card to view QR code and opening hours"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-[#991b1b] hover:bg-red-50"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Flip for QR</span>
                </button>
              </div>
            </div>
          </div>

          {/* BACK FACE */}
          <div
            aria-hidden={!flipped}
            inert={!flipped || undefined}
            className={`backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-[#0f172a] text-white shadow-2xl ${
              flipped ? "pointer-events-auto z-20" : "pointer-events-none z-0"
            }`}
          >
            <div className="tricolor-bar" aria-hidden="true" />
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-4 text-center">
              <div className="rounded-2xl border-2 border-[#f07832]/70 bg-white p-2.5 shadow-lg">
                <img
                  src="/api/qr?mode=vcard"
                  alt={`QR Code to save ${shopCard.ownerName} contact card`}
                  width={128}
                  height={128}
                  loading="lazy"
                  className="h-32 w-32"
                />
              </div>
              <p className="mt-3 text-xs font-bold uppercase tracking-widest text-amber-300">
                Scan to Save Contact
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {shopCard.shortBio}
              </p>
              <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-[11px] text-slate-200">
                <Clock className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span>{formattedHours}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 bg-slate-900/90 px-4 py-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat with Shree Enterprises on WhatsApp from Shop Card"
                onClick={() => trackConversionEvent("whatsapp_click", { location: "shop_card_back" })}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#15803d] px-3 text-xs font-semibold text-white hover:bg-[#166534]"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
              <a
                href={shopCard.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open Shree Enterprises store location on Google Maps"
                onClick={() => trackConversionEvent("directions_click", { location: "shop_card_back" })}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-white hover:bg-slate-700"
              >
                <MapPin className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>Maps</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  trackConversionEvent("qr_flip", { face: "front", location: "shop_card" });
                  setFlipped(false);
                }}
                aria-label="Flip card back to contact details"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Front</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
