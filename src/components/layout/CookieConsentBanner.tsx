"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Cookie, Settings2, X } from "lucide-react";
import {
  OPEN_COOKIE_PREFERENCES_EVENT,
  readConsentState,
  saveConsentState,
} from "@/lib/consent";

export function CookieConsentBanner() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  useEffect(() => {
    const existing = readConsentState();
    const raf = window.requestAnimationFrame(() => {
      setMounted(true);
      if (!existing) {
        setOpen(true);
        setAnalyticsEnabled(false);
      } else {
        setAnalyticsEnabled(existing.analytics);
      }
    });

    const onOpenPrefs = () => {
      const latest = readConsentState();
      setAnalyticsEnabled(latest ? latest.analytics : false);
      setShowPreferences(true);
      setOpen(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && showPreferences) {
        setShowPreferences(false);
      }
    };

    window.addEventListener(OPEN_COOKIE_PREFERENCES_EVENT, onOpenPrefs);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener(OPEN_COOKIE_PREFERENCES_EVENT, onOpenPrefs);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showPreferences]);

  if (!mounted || !open) return null;

  const handleAcceptAll = () => {
    saveConsentState(true);
    setAnalyticsEnabled(true);
    setShowPreferences(false);
    setOpen(false);
  };

  const handleDecline = () => {
    saveConsentState(false);
    setAnalyticsEnabled(false);
    setShowPreferences(false);
    setOpen(false);
  };

  const handleSavePrefs = () => {
    saveConsentState(analyticsEnabled);
    setShowPreferences(false);
    setOpen(false);
  };

  return (
    <aside
      id="cookie-consent-banner"
      aria-label="Cookie and privacy consent"
      className="no-print fixed bottom-3 left-3 right-3 z-[60] max-w-[350px] sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-[360px]"
    >
      <div className="overflow-hidden rounded-2xl border border-slate-700 bg-[#0b1220] text-white shadow-2xl">
        <div className="tricolor-bar" aria-hidden="true" />
        <div className="p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Cookie className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Privacy Notice</span>
            </div>
            {readConsentState() && (
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close cookie preferences"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <p className="mt-1.5 text-xs leading-snug text-slate-200">
            Essential cookies keep forms secure. Optional analytics track clicks.{" "}
            <Link
              href="/privacy"
              className="inline-flex min-h-[24px] items-center font-semibold text-amber-300 underline hover:text-amber-200"
            >
              Privacy Policy
            </Link>
            .
          </p>

          {showPreferences && (
            <div className="mt-3 space-y-2.5 rounded-xl border border-slate-700 bg-slate-900/90 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-white">Strictly Necessary Storage</p>
                  <p className="text-slate-300">Required for anti-spam, session security, and consent choice.</p>
                </div>
                <span className="shrink-0 rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                  Always On
                </span>
              </div>

              <label
                htmlFor="cookie-analytics-toggle"
                className="flex cursor-pointer items-center justify-between gap-3 border-t border-slate-800 pt-2.5"
              >
                <div>
                  <span className="block font-bold text-white">Analytics (Google Analytics 4)</span>
                  <span className="block text-slate-300">
                    Measures WhatsApp, phone, quote, and navigation conversions only after opt-in.
                  </span>
                </div>
                <input
                  id="cookie-analytics-toggle"
                  type="checkbox"
                  checked={analyticsEnabled}
                  onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-[#15803d]"
                />
              </label>
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleAcceptAll}
              className="inline-flex min-h-[36px] flex-1 items-center justify-center rounded-xl bg-[#15803d] px-3 text-xs font-bold text-white hover:bg-[#166534]"
            >
              Accept All
            </button>
            <button
              type="button"
              onClick={handleDecline}
              className="inline-flex min-h-[36px] items-center justify-center rounded-xl border border-slate-600 bg-slate-800 px-3 text-xs font-bold text-white hover:bg-slate-700"
            >
              Decline
            </button>
            {showPreferences ? (
              <button
                type="button"
                onClick={handleSavePrefs}
                className="inline-flex min-h-[36px] items-center justify-center rounded-xl bg-[#c62828] px-3 text-xs font-bold text-white hover:bg-[#a71f1f]"
              >
                Save Preferences
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowPreferences(true)}
                aria-expanded={showPreferences}
                className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-600 px-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 hover:text-white"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Preferences</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}

