"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MapPin, Phone, MessageCircle, Mail, Clock, Send, Copy, Check, ShieldCheck } from "lucide-react";
import type { ShopCardConfig } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { trackConversionEvent } from "@/lib/analytics";
import { extractZodFieldErrors, leadSubmissionSchema } from "@/lib/validators";
import { useToast } from "@/components/ui/ToastProvider";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

const QUICK_TOPICS = [
  "Computers & Laptops",
  "Hardware & Parts",
  "Wi-Fi & LAN",
  "Software & Keys",
  "Bulk Quote",
] as const;

export function ContactMapSection({ shopCard }: { shopCard: ShopCardConfig }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState<string>("Computers & Laptops");
  const [message, setMessage] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const formLoadedAtRef = useRef<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submittedWaUrl, setSubmittedWaUrl] = useState("");
  const [copiedAddr, setCopiedAddr] = useState(false);

  const { showToast } = useToast();

  useEffect(() => {
    formLoadedAtRef.current = Date.now();
  }, []);

  const waDirect = buildWhatsAppUrl(
    `Hello ${shopCard.businessName}, I would like to inquire about a product.`,
    shopCard.whatsappDigits
  );

  const copyAddress = async () => {
    const full = `${shopCard.streetAddress}, ${shopCard.city}, ${shopCard.state} ${shopCard.postalCode}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedAddr(true);
      showToast("Store address copied");
      setTimeout(() => setCopiedAddr(false), 2500);
    } catch {
      showToast(full, "info");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setFieldErrors({});
    setSubmittedWaUrl("");

    const payload = {
      source: "contact_form" as const,
      name,
      phone,
      email: "",
      category,
      preferredBrand: "",
      message,
      consentAccepted,
      honeypot,
      turnstileToken,
      formLoadedAt: formLoadedAtRef.current || Date.now(),
      pagePath: typeof window !== "undefined" ? window.location.pathname : "/contact",
    };

    const clientCheck = leadSubmissionSchema.safeParse(payload);
    if (!clientCheck.success) {
      const errs = extractZodFieldErrors(clientCheck.error);
      setFieldErrors(errs);
      setErrorMsg(
        clientCheck.error.issues[0]?.message ||
          "Please fix the highlighted fields and accept the Privacy Policy."
      );
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        issues?: Record<string, string[]>;
        whatsappUrl?: string;
      };
      if (!res.ok) {
        if (json.issues) {
          const mapped: Record<string, string> = {};
          for (const [k, v] of Object.entries(json.issues)) {
            if (v?.[0]) mapped[k] = v[0];
          }
          setFieldErrors(mapped);
        }
        setErrorMsg(json.error || "Please check all required fields and privacy consent.");
        return;
      }

      trackConversionEvent("quote_submit", { source: "contact_form", category });
      showToast("Inquiry saved! You can now send it on WhatsApp too.");
      setSubmittedWaUrl(json.whatsappUrl || waDirect);
      setName("");
      setPhone("");
      setMessage("");
      setConsentAccepted(false);
    } catch {
      setErrorMsg("Unable to submit right now. Please message us directly on WhatsApp.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="bg-[var(--bg-primary)] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c62828]">
            Contact &amp; Store Location
          </p>
          <h2
            id="contact-heading"
            className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
          >
            Visit Our Rajarampuri Store or Send an Inquiry
          </h2>
          <p className="mt-2 text-base text-slate-600">
            Call, chat on WhatsApp, check directions, or submit your requirement below.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="tricolor-bar" aria-hidden="true" />
              <div className="space-y-4 p-6">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#c62828]" aria-hidden="true" />
                  <div>
                    <h3 id="store-address-heading" className="font-display text-base font-bold text-slate-900">
                      Store Address
                    </h3>
                    <p className="mt-0.5 text-sm text-slate-700">
                      {shopCard.streetAddress}, {shopCard.city}, {shopCard.state}{" "}
                      {shopCard.postalCode}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <a
                        href={shopCard.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackConversionEvent("directions_click", { location: "contact_section" })
                        }
                        className="inline-flex min-h-[40px] items-center rounded-xl bg-[#0f172a] px-3.5 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        Get Google Maps Directions
                      </a>
                      <button
                        type="button"
                        onClick={copyAddress}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedAddr ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy Address</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <a
                    href={`tel:${shopCard.phoneE164}`}
                    onClick={() =>
                      trackConversionEvent("call_click", { location: "contact_section" })
                    }
                    className="flex min-h-[52px] items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 hover:border-[#c62828]"
                  >
                    <Phone className="h-5 w-5 text-[#c62828]" aria-hidden="true" />
                    <div>
                      <span className="block text-[11px] font-semibold uppercase text-slate-600">
                        Call Store
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {shopCard.phoneDisplay}
                      </span>
                    </div>
                  </a>

                  <a
                    href={waDirect}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackConversionEvent("whatsapp_click", { location: "contact_section" })
                    }
                    className="flex min-h-[52px] items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 hover:border-[#15803d]"
                  >
                    <MessageCircle className="h-5 w-5 text-[#15803d]" aria-hidden="true" />
                    <div>
                      <span className="block text-[11px] font-semibold uppercase text-emerald-700">
                        WhatsApp
                      </span>
                      <span className="text-sm font-bold text-emerald-950">
                        {shopCard.whatsappDisplay}
                      </span>
                    </div>
                  </a>
                </div>

                <div className="flex items-center gap-3 border-t border-slate-100 pt-4 text-sm">
                  <Mail className="h-4 w-4 shrink-0 text-[#c62828]" aria-hidden="true" />
                  <a
                    href={`mailto:${shopCard.email}`}
                    className="inline-flex min-h-[24px] items-center font-semibold text-slate-800 hover:text-[#c62828]"
                  >
                    {shopCard.email}
                  </a>
                </div>

                <div className="flex items-start gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                  <div>
                    <strong className="text-slate-900">Store Hours: </strong>
                    {shopCard.openingHours ? (
                      <span>
                        {shopCard.openingHours
                          .map(
                            (h) =>
                              `${h.day.slice(0, 3)}: ${h.closed ? "Closed" : `${h.open}–${h.close}`}`
                          )
                          .join(" · ")}
                      </span>
                    ) : (
                      <span>{shopCard.openingHoursNote}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <iframe
                title="Shree Enterprises Rajarampuri Kolhapur Google Map"
                src={shopCard.googleMapsEmbedUrl}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-72 w-full border-0"
              />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h3 id="request-pricing-heading" className="font-display text-2xl font-extrabold text-slate-900">
                Request Pricing or Stock Availability
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Submit your requirement to save an inquiry and open a prefilled WhatsApp message to{" "}
                {shopCard.ownerName}.
              </p>

              <form
                id="contact-enquiry-form"
                name="contactEnquiryForm"
                noValidate
                toolname="submitEnquiry"
                tooldescription="Submit a computer, laptop, hardware, networking, or software enquiry to Shree Enterprises Kolhapur with DPDP privacy consent."
                onSubmit={handleSubmit}
                className="mt-6 space-y-4"
              >
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="contact-website-hp">Website</label>
                  <input
                    id="contact-website-hp"
                    name="websiteHp"
                    type="text"
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="lead-name" className="block text-xs font-bold text-slate-700">
                      Your Name *
                    </label>
                    <input
                      id="lead-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? "lead-name-err" : undefined}
                      toolparamdescription="Full name of the customer or buyer"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Rohan Patil"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 aria-[invalid=true]:border-red-600"
                    />
                    {fieldErrors.name && (
                      <p id="lead-name-err" className="mt-1 text-xs font-medium text-red-700">
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="lead-phone" className="block text-xs font-bold text-slate-700">
                      Mobile Number (India) *
                    </label>
                    <input
                      id="lead-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? "lead-phone-err" : undefined}
                      toolparamdescription="10-digit Indian mobile number starting with 6 to 9"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 aria-[invalid=true]:border-red-600"
                    />
                    {fieldErrors.phone && (
                      <p id="lead-phone-err" className="mt-1 text-xs font-medium text-red-700">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-700">
                    What do you need help with? (Tap to pick)
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Inquiry topic">
                    {QUICK_TOPICS.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        aria-pressed={category === topic}
                        onClick={() => setCategory(topic)}
                        className={`inline-flex min-h-[32px] items-center rounded-full border px-3 text-xs font-semibold transition-colors ${
                          category === topic
                            ? "border-[#c62828] bg-[#c62828] text-white"
                            : "border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-400"
                        }`}
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="lead-message" className="block text-xs font-bold text-slate-700">
                    Requirement Details *
                  </label>
                  <textarea
                    id="lead-message"
                    name="message"
                    required
                    rows={3}
                    aria-invalid={Boolean(fieldErrors.message)}
                    aria-describedby={fieldErrors.message ? "lead-message-err" : undefined}
                    toolparamdescription="Specific laptop/PC specs, use case, quantity, or software enquiry message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share model, budget, or software count..."
                    className="mt-1 w-full rounded-xl border border-slate-300 p-3.5 text-sm text-slate-900 aria-[invalid=true]:border-red-600"
                  />
                  {fieldErrors.message && (
                    <p id="lead-message-err" className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="flex items-start gap-2.5 text-xs text-slate-700">
                    <input
                      id="lead-consent"
                      name="consentAccepted"
                      type="checkbox"
                      required
                      aria-invalid={Boolean(fieldErrors.consentAccepted)}
                      aria-describedby={fieldErrors.consentAccepted ? "lead-consent-err" : undefined}
                      toolparamdescription="Explicit privacy consent checkbox under DPDP Act 2023"
                      checked={consentAccepted}
                      onChange={(e) => setConsentAccepted(e.target.checked)}
                      className="mt-0.5 h-6 w-6 min-h-[24px] min-w-[24px] shrink-0 rounded border-slate-300"
                    />
                    <span>
                      I agree to store my details under the{" "}
                      <Link
                        href="/privacy"
                        className="inline-flex min-h-[24px] items-center font-bold text-[#c62828] underline"
                      >
                        Privacy Policy
                      </Link>{" "}
                      (DPDP Act 2023) to reply to this quote.
                    </span>
                  </label>
                  {fieldErrors.consentAccepted && (
                    <p id="lead-consent-err" className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.consentAccepted}
                    </p>
                  )}
                </div>

                <div className="grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 sm:grid-cols-3">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803d]" aria-hidden="true" />
                    <span>Brand Warranty</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803d]" aria-hidden="true" />
                    <span>Live Stock Check</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803d]" aria-hidden="true" />
                    <span>Direct Owner Help</span>
                  </div>
                </div>

                <TurnstileWidget onToken={setTurnstileToken} />

                {errorMsg && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700"
                  >
                    {errorMsg}
                  </p>
                )}

                {submittedWaUrl && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
                  >
                    <span className="font-semibold">
                      Inquiry saved! Continue on WhatsApp for fastest response:
                    </span>
                    <a
                      href={submittedWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#15803d] px-4 text-xs font-bold text-white"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Open WhatsApp</span>
                    </a>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-shimmer relative inline-flex min-h-[48px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#c62828] px-6 text-sm font-bold text-white shadow-md hover:bg-[#a71f1f] disabled:opacity-60"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? "Submitting Inquiry..." : "Submit Inquiry & Build WhatsApp Message"}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
