"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Megaphone, X } from "lucide-react";
import type { AnnouncementConfig } from "@/lib/types";

export function AnnouncementBanner({ announcements }: { announcements: AnnouncementConfig[] }) {
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setNowMs(Date.now()));
    return () => window.cancelAnimationFrame(id);
  }, []);

  if (nowMs === null) return null;

  const active = announcements.find((a) => {
    if (!a.isActive || dismissedIds.includes(a.id)) return false;
    if (a.startDate && nowMs < Date.parse(a.startDate)) return false;
    if (a.endDate && nowMs > Date.parse(a.endDate)) return false;
    return true;
  });

  if (!active) return null;

  if (active.displayType === "popup") {
    return (
      <div
        role="dialog"
        aria-modal="false"
        aria-label={active.title}
        className="fixed bottom-24 left-4 z-50 max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#c62828]">
            <Megaphone className="h-4 w-4" aria-hidden="true" />
            <span>Store Notice</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedIds((prev) => [...prev, active.id])}
            aria-label="Close announcement"
            className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <h3 className="mt-2 font-display text-base font-bold text-slate-900">{active.title}</h3>
        <p className="mt-1 text-sm text-slate-600">{active.message}</p>
        {active.ctaHref && active.ctaLabel && (
          <Link
            href={active.ctaHref}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-[#c62828] px-4 text-sm font-semibold text-white hover:bg-[#a71f1f]"
          >
            {active.ctaLabel}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="relative z-40 bg-[#c62828] px-4 py-2 text-center text-xs font-semibold text-white sm:text-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 pr-8">
        <span>
          <strong>{active.title}:</strong> {active.message}
        </span>
        {active.ctaHref && active.ctaLabel && (
          <Link
            href={active.ctaHref}
            className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#c62828] hover:bg-slate-100"
          >
            {active.ctaLabel}
          </Link>
        )}
        <button
          type="button"
          onClick={() => setDismissedIds((prev) => [...prev, active.id])}
          aria-label="Dismiss announcement banner"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-white/80 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

