import { readConsentState } from "./consent";

export type ConversionEventName =
  | "whatsapp_click"
  | "call_click"
  | "quote_submit"
  | "directions_click"
  | "vcard_download"
  | "shop_card_share"
  | "brochure_print"
  | "qr_flip"
  | "social_click"
  | "nav_click"
  | "dpdp_deletion_submit";

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Lightweight, consent-gated event tracker.
 * Safely no-ops on SSR, when analytics consent is declined, or when GA4/GTM is unconfigured.
 */
export function trackEvent(
  eventName: ConversionEventName | (string & {}),
  params: Record<string, string | number | boolean> = {}
) {
  if (typeof window === "undefined") return;

  const consent = readConsentState();
  if (!consent?.analytics) return;

  const hasGa = typeof window.gtag === "function" || Array.isArray(window.dataLayer);
  if (!hasGa) return;

  const payload = {
    event: eventName,
    page_path: window.location.pathname,
    timestamp: Date.now(),
    ...params,
  };

  if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push(payload);
  }
  if (typeof window.gtag === "function") {
    window.gtag("event", eventName, params);
  }
}

export function trackConversionEvent(
  eventName: ConversionEventName,
  params: Record<string, string | number | boolean> = {}
) {
  trackEvent(eventName, params);
}
