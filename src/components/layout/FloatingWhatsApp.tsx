"use client";

import React, { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { trackConversionEvent } from "@/lib/analytics";

export function FloatingWhatsApp({ whatsappDigits }: { whatsappDigits: string }) {
  const [footerVisible, setFooterVisible] = useState(false);
  const [pastMobileHero, setPastMobileHero] = useState(false);

  useEffect(() => {
    const footer = document.getElementById("site-footer");
    let obs: IntersectionObserver | null = null;
    if (footer) {
      obs = new IntersectionObserver(
        ([entry]) => setFooterVisible(entry.isIntersecting),
        { threshold: 0.08 }
      );
      obs.observe(footer);
    }

    const onScroll = () => {
      const isMobile = window.innerWidth < 768;
      // On mobile, hide floating button while inside the top hero/header CTA area to prevent overlap
      setPastMobileHero(!isMobile || window.scrollY > 520);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      obs?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const visible = !footerVisible && pastMobileHero;

  const href = buildWhatsAppUrl(
    "Hello Shree Enterprises, I found your website and would like to inquire.",
    whatsappDigits
  );

  return (
    <div
      aria-hidden={!visible}
      className={`floating-wa-wrap fixed bottom-5 right-5 z-40 transition-all duration-300 ${
        visible ? "visible translate-y-0 opacity-100" : "invisible pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <div className="relative">
        <span
          className="pointer-events-none absolute -inset-1 rounded-full bg-emerald-400/25 animate-ping motion-reduce:hidden"
          aria-hidden="true"
        />
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackConversionEvent("whatsapp_click", { location: "floating_button" })}
          aria-label="Chat with Shree Enterprises on WhatsApp"
          className="group relative inline-flex min-h-[52px] items-center gap-2.5 rounded-full bg-[#15803d] px-4 py-3 text-sm font-bold text-white shadow-xl ring-4 ring-emerald-500/20 transition-transform hover:scale-105 hover:bg-[#166534]"
        >
          <MessageCircle className="relative h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="relative hidden sm:inline">WhatsApp Us</span>
        </a>
      </div>
    </div>
  );
}
