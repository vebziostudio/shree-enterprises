"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Check, MessageCircle, FileText, ArrowRight, Sparkles } from "lucide-react";
import { buildQuickQuoteWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { trackConversionEvent } from "@/lib/analytics";
import { QUOTE_STEPS } from "@/lib/seo";
import { toHeadingId } from "@/lib/sanitize";
import { extractZodFieldErrors, leadSubmissionSchema } from "@/lib/validators";
import { useToast } from "@/components/ui/ToastProvider";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

const USE_CASES = [
  {
    id: "student",
    label: "Student / Coding",
    category: "Computers & Laptops",
    brands: ["Dell", "HP", "Lenovo", "Intel"],
    summary:
      "Fast NVMe SSD drives, solid keys, and clear screens for coding, classes, and study work.",
    checklist: [
      "Intel Core i3 or i5 chip.",
      "8 GB to 16 GB RAM plus NVMe SSD.",
      "Genuine Windows and a Logitech mouse.",
    ],
  },
  {
    id: "office",
    label: "Office / Tally & GST",
    category: "Computers & Laptops",
    brands: ["HP", "Dell", "Lenovo", "Microsoft", "AVG"],
    summary:
      "Steady desktop PCs and work laptops built for Tally Prime, GST bills, and daily shop work.",
    checklist: [
      "Licensed Microsoft Windows and Office.",
      "BenQ or Dell eye-care desk screen.",
      "AVG safety tools for billing PCs.",
    ],
  },
  {
    id: "gaming",
    label: "Gaming / Editing",
    category: "Hardware & Peripherals",
    brands: ["Intel", "BenQ", "Logitech", "Creative"],
    summary:
      "Fast desktop PCs, bright screens, and clean sound gear for games, design, and video tasks.",
    checklist: [
      "High-speed Intel Core PC base.",
      "BenQ screen and Logitech desk gear.",
      "Creative sound and easy-to-upgrade case.",
    ],
  },
  {
    id: "networking",
    label: "Wi-Fi / Office Network",
    category: "Networking & Connectivity",
    brands: ["D-Link", "Cisco Systems"],
    summary:
      "Strong Wi-Fi routers and fast gigabit LAN switches for homes, clinics, schools, and labs.",
    checklist: [
      "Dual-band Wi-Fi coverage.",
      "Fast gigabit LAN switch.",
      "Multi-desk office cable plan.",
    ],
  },
  {
    id: "software",
    label: "Software / Antivirus",
    category: "Software & Endpoint Security",
    brands: ["Microsoft", "AVG"],
    summary:
      "Official Microsoft Windows and Office packs plus AVG tools with store setup help.",
    checklist: [
      "AVG keys for one or more PCs.",
      "Microsoft Windows and Office packs.",
      "Renewal and setup guidance.",
    ],
  },
] as const;

const BUDGET_TIERS = [
  {
    id: "essential",
    label: "Essential",
    note: "Best value for study, home, and light daily tasks.",
  },
  {
    id: "balanced",
    label: "Balanced",
    note: "Great fit for daily work, multi-tab study, and long life.",
  },
  {
    id: "pro",
    label: "Pro / Business",
    note: "Built for heavy loads, labs, clinics, and team offices.",
  },
] as const;

export function QuickQuoteFinder({ whatsappDigits }: { whatsappDigits: string }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedUseCaseId, setSelectedUseCaseId] = useState<string>("student");
  const [selectedTierId, setSelectedTierId] = useState<string>("balanced");
  const [showInquiryDrawer, setShowInquiryDrawer] = useState(false);

  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadQty, setLeadQty] = useState("1");
  const [leadNotes, setLeadNotes] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const formLoadedAtRef = useRef<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const { showToast } = useToast();

  const activeUseCase = useMemo(
    () => USE_CASES.find((u) => u.id === selectedUseCaseId) || USE_CASES[0],
    [selectedUseCaseId]
  );
  const activeTier = useMemo(
    () => BUDGET_TIERS.find((t) => t.id === selectedTierId) || BUDGET_TIERS[1],
    [selectedTierId]
  );

  const waMessage = buildQuickQuoteWhatsAppMessage({
    useCase: activeUseCase.label,
    tier: activeTier.label,
    brands: [...activeUseCase.brands],
  });
  const waHref = buildWhatsAppUrl(waMessage, whatsappDigits);

  const toggleDrawer = () => {
    setShowInquiryDrawer((prev) => {
      const next = !prev;
      if (next) formLoadedAtRef.current = Date.now();
      return next;
    });
  };

  const handleSaveQuickInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    const payload = {
      source: "quick_quote_finder" as const,
      name: leadName,
      phone: leadPhone,
      email: leadEmail,
      useCase: activeUseCase.label,
      budgetTier: activeTier.label,
      category: activeUseCase.category,
      preferredBrand: activeUseCase.brands.join(", "),
      quantity: leadQty,
      message:
        leadNotes.trim() ||
        `Quick Quote request for ${activeUseCase.label} (${activeTier.label}), Qty: ${leadQty}.`,
      consentAccepted,
      honeypot,
      turnstileToken,
      formLoadedAt: formLoadedAtRef.current || Date.now(),
      pagePath: "/",
    };

    const clientCheck = leadSubmissionSchema.safeParse(payload);
    if (!clientCheck.success) {
      const errs = extractZodFieldErrors(clientCheck.error);
      setFieldErrors(errs);
      setFormError(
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
        setFormError(json.error || "Please check your name, mobile number, and privacy consent.");
        return;
      }
      trackConversionEvent("quote_submit", {
        source: "quick_quote_finder",
        use_case: activeUseCase.id,
        tier: activeTier.id,
      });
      showToast("Quote inquiry saved! Opening WhatsApp...");
      setShowInquiryDrawer(false);
      if (json.whatsappUrl) {
        window.open(json.whatsappUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      setFormError("Could not submit right now. Please click Send This on WhatsApp.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="quote-finder"
      aria-labelledby="qf-heading"
      className="bg-[#0b1220] py-16 text-white sm:py-20"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#f07832]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quick Quote Finder</span>
          </p>
          <h2 id="qf-heading" className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">
            Get a Custom IT Pick in 2 Steps
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
            Pick what you need it for and choose your budget. Then send a quick WhatsApp message or save a callback note.
          </p>
        </div>

        <div className="mt-10 overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/90 shadow-2xl">
          <div className="border-b border-slate-800 bg-slate-950/60 px-6 py-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span>Step {step} of 2</span>
              <span>{step === 1 ? "Select Use Case" : "Select Budget Tier & Send"}</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#c62828] via-[#f07832] to-[#f2c94c] transition-all duration-500"
                style={{ width: step === 1 ? "50%" : "100%" }}
              />
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div>
              <p className="text-sm font-bold text-slate-200">1. What will you use it for?</p>
              <div className="mt-3 flex flex-wrap gap-2.5" role="group" aria-label="Use case selector">
                {USE_CASES.map((item) => {
                  const selected = item.id === selectedUseCaseId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedUseCaseId(item.id);
                        setStep(2);
                      }}
                      className={`inline-flex min-h-[44px] items-center rounded-xl border px-4 text-sm font-semibold transition-all ${
                        selected
                          ? "border-[#f07832] bg-[#c62828] text-white shadow-md"
                          : "border-slate-700 bg-slate-800/80 text-slate-200 hover:border-slate-500 hover:bg-slate-800"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6">
              <p className="text-sm font-bold text-slate-200">2. Choose your budget tier</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3" role="group" aria-label="Budget tier selector">
                {BUDGET_TIERS.map((tier) => {
                  const selected = tier.id === selectedTierId;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedTierId(tier.id);
                        setStep(2);
                      }}
                      className={`flex min-h-[68px] flex-col items-start justify-center rounded-xl border px-4 py-3 text-left transition-all ${
                        selected
                          ? "border-[#f2c94c] bg-white/10 text-white ring-1 ring-[#f2c94c]"
                          : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <span className="text-sm font-bold">{tier.label}</span>
                      <span className="mt-0.5 text-xs text-slate-400">{tier.note}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${selectedUseCaseId}-${selectedTierId}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
                aria-live="polite"
                className="mt-7 overflow-hidden rounded-2xl border border-slate-700/80 bg-white text-slate-900"
              >
                <div className="tricolor-bar" aria-hidden="true" />
                <div className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3
                      id={toHeadingId(`${activeUseCase.label}-${activeTier.label}`, "quote-rec")}
                      className="font-display text-xl font-extrabold text-slate-900"
                    >
                      {activeUseCase.label} · {activeTier.label}
                    </h3>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      Call / WhatsApp for latest Kolhapur pricing
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-slate-600">
                    {activeUseCase.summary} ({activeTier.note}.)
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {activeUseCase.brands.map((brand) => (
                      <span
                        key={brand}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800"
                      >
                        {brand}
                      </span>
                    ))}
                  </div>

                  <ul className="mt-4 space-y-2 text-sm text-slate-700">
                    {activeUseCase.checklist.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" aria-hidden="true" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackConversionEvent("whatsapp_click", {
                          location: "quick_quote_finder",
                          use_case: activeUseCase.id,
                        })
                      }
                      className="btn-shimmer relative inline-flex min-h-[48px] items-center gap-2 overflow-hidden rounded-xl bg-[#15803d] px-5 text-sm font-bold text-white shadow-md hover:bg-[#166534]"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Send This on WhatsApp</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      onClick={toggleDrawer}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-900 hover:bg-slate-100"
                    >
                      <FileText className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
                      <span>{showInquiryDrawer ? "Hide Inquiry Form" : "Pre-fill Inquiry Form"}</span>
                    </button>
                  </div>

                  {showInquiryDrawer && (
                    <form
                      id="quick-quote-inquiry-form"
                      name="quickQuoteForm"
                      noValidate
                      toolname="submitQuickQuoteEnquiry"
                      tooldescription="Submit a 2-step hardware or software quote enquiry with customer name, Indian mobile number, and DPDP consent."
                      onSubmit={handleSaveQuickInquiry}
                      className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2"
                    >
                      <div className="hidden" aria-hidden="true">
                        <label htmlFor="qf-hp">Company URL</label>
                        <input
                          id="qf-hp"
                          name="companyUrl"
                          type="text"
                          autoComplete="off"
                          value={honeypot}
                          onChange={(e) => setHoneypot(e.target.value)}
                        />
                      </div>

                      <div>
                        <label htmlFor="qf-name" className="block text-xs font-bold text-slate-700">
                          Your Name *
                        </label>
                        <input
                          id="qf-name"
                          name="name"
                          type="text"
                          autoComplete="name"
                          required
                          aria-invalid={Boolean(fieldErrors.name)}
                          aria-describedby={fieldErrors.name ? "qf-name-err" : undefined}
                          toolparamdescription="Customer full name"
                          value={leadName}
                          onChange={(e) => setLeadName(e.target.value)}
                          placeholder="e.g., Rohan Patil"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 aria-[invalid=true]:border-red-600"
                        />
                        {fieldErrors.name && (
                          <p id="qf-name-err" className="mt-1 text-xs font-medium text-red-700">
                            {fieldErrors.name}
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="qf-phone" className="block text-xs font-bold text-slate-700">
                          Mobile Number (India) *
                        </label>
                        <input
                          id="qf-phone"
                          name="phone"
                          type="tel"
                          autoComplete="tel"
                          required
                          aria-invalid={Boolean(fieldErrors.phone)}
                          aria-describedby={fieldErrors.phone ? "qf-phone-err" : undefined}
                          toolparamdescription="10-digit Indian mobile number"
                          value={leadPhone}
                          onChange={(e) => setLeadPhone(e.target.value)}
                          placeholder="+91 98XXXXXXXX"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 aria-[invalid=true]:border-red-600"
                        />
                        {fieldErrors.phone && (
                          <p id="qf-phone-err" className="mt-1 text-xs font-medium text-red-700">
                            {fieldErrors.phone}
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="qf-email" className="block text-xs font-bold text-slate-700">
                          Email (Optional)
                        </label>
                        <input
                          id="qf-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          aria-invalid={Boolean(fieldErrors.email)}
                          aria-describedby={fieldErrors.email ? "qf-email-err" : undefined}
                          toolparamdescription="Optional customer email address"
                          value={leadEmail}
                          onChange={(e) => setLeadEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 aria-[invalid=true]:border-red-600"
                        />
                        {fieldErrors.email && (
                          <p id="qf-email-err" className="mt-1 text-xs font-medium text-red-700">
                            {fieldErrors.email}
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="qf-qty" className="block text-xs font-bold text-slate-700">
                          Quantity
                        </label>
                        <input
                          id="qf-qty"
                          name="quantity"
                          type="text"
                          toolparamdescription="Requested unit count"
                          value={leadQty}
                          onChange={(e) => setLeadQty(e.target.value)}
                          placeholder="1"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="qf-notes" className="block text-xs font-bold text-slate-700">
                          Additional Specs or Questions
                        </label>
                        <textarea
                          id="qf-notes"
                          name="message"
                          rows={2}
                          toolparamdescription="Specifications, use case notes, or model questions"
                          value={leadNotes}
                          onChange={(e) => setLeadNotes(e.target.value)}
                          placeholder={`Looking for ${activeUseCase.label} (${activeTier.label})...`}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="flex items-start gap-2.5 text-xs text-slate-700">
                          <input
                            id="qf-consent"
                            name="consentAccepted"
                            type="checkbox"
                            required
                            aria-invalid={Boolean(fieldErrors.consentAccepted)}
                            aria-describedby={fieldErrors.consentAccepted ? "qf-consent-err" : undefined}
                            checked={consentAccepted}
                            onChange={(e) => setConsentAccepted(e.target.checked)}
                            className="mt-0.5 h-6 w-6 min-h-[24px] min-w-[24px] shrink-0 rounded border-slate-300"
                          />
                          <span>
                            I agree to the{" "}
                            <Link
                              href="/privacy"
                              className="inline-flex min-h-[24px] items-center font-bold text-[#c62828] underline"
                            >
                              Privacy Policy
                            </Link>{" "}
                            and consent to Shree Enterprises storing my contact details solely to
                            respond to this inquiry (DPDP Act 2023).
                          </span>
                        </label>
                        {fieldErrors.consentAccepted && (
                          <p id="qf-consent-err" className="mt-1 text-xs font-medium text-red-700">
                            {fieldErrors.consentAccepted}
                          </p>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <TurnstileWidget onToken={setTurnstileToken} />
                      </div>

                      {formError && (
                        <p role="alert" className="text-xs font-semibold text-red-700 sm:col-span-2">
                          {formError}
                        </p>
                      )}
                      <div className="sm:col-span-2">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0f172a] px-6 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                        >
                          {submitting ? "Saving Inquiry..." : "Save Inquiry & Open WhatsApp"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <h3 id="how-to-get-a-quote" className="font-display text-lg font-extrabold text-white">
            How to Get a Quote from Shree Enterprises?
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Getting a quote takes less than two minutes. First pick your use case and budget tier
            above. Next click WhatsApp or fill our quick form, and we&apos;ll reply fast. Business
            Head Amit Gadgil shares live Kolhapur stock and today&apos;s best store price.
          </p>
          <ol id="how-to-get-a-quote-steps" className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {QUOTE_STEPS.map((st, idx) => (
              <li
                key={st.name}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#c62828] text-[11px] font-bold text-white">
                  {idx + 1}
                </span>
                <p className="mt-2 font-display text-sm font-bold text-white">{st.name}</p>
                <p className="mt-1 leading-relaxed text-slate-300">{st.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
