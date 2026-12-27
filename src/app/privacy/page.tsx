import type { Metadata } from "next";
import { readCmsState } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { CookieSettingsButton } from "@/components/layout/CookieSettingsButton";
import { PrivacyDeletionForm } from "@/components/pages/PrivacyDeletionForm";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Policy & DPDP Data Rights | Shree Enterprises",
  description:
    "Read Shree Enterprises Kolhapur Privacy Policy covering AES-256-GCM lead encryption, cookie consent controls, 24-month retention, and DPDP Act 2023 erasure.",
  path: "/privacy",
});

export default async function PrivacyPage() {
  const state = await readCmsState();
  const c = state.shopCard;

  return (
    <>
      <SiteHeader shopCard={c} />
      <main id="main-content" className="pt-20">
        <section className="bg-[#0b1220] py-12 text-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
              Privacy Notice &amp; Data Protection
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Effective Date: December 24, 2026 · {c.businessName}, {c.city}
            </p>
          </div>
        </section>

        <article className="mx-auto max-w-4xl space-y-8 px-4 py-12 text-sm leading-relaxed text-slate-700 sm:px-6 lg:px-8">
          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              1. Purpose &amp; Consent (DPDP Act, 2023)
            </h2>
            <p className="mt-2">
              When you voluntarily submit an inquiry via our Quick Quote Finder or Contact Form with
              explicit consent, {c.businessName} collects your name, mobile number, optional email,
              and product requirement solely to respond with stock availability and product
              quotations.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              2. Field-Level Encryption &amp; Access Controls
            </h2>
            <p className="mt-2">
              Customer phone numbers and emails are encrypted at rest using AES-256-GCM field-level
              encryption and masked in administrative list views. Unmasked contact details may only
              be accessed by the Data Fiduciary owner ({c.ownerName}) with audit trail logging.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              3. Cookies, LocalStorage &amp; Analytics Consent
            </h2>
            <p className="mt-2">
              Strictly necessary browser storage is used only to remember your privacy preference
              and secure admin sessions. Optional Google Analytics 4 (GA4) measurement scripts stay
              disabled until you explicitly click <strong>Accept All</strong> or enable Analytics
              under Preferences. You may change or withdraw analytics consent at any time:
            </p>
            <div className="mt-3">
              <CookieSettingsButton
                label="Manage Cookie Preferences"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-900 hover:bg-slate-50"
              />
            </div>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              4. Retention Policy
            </h2>
            <p className="mt-2">
              Closed and inactive inquiry records are automatically erased after{" "}
              <strong>{state.settings.leadRetentionMonths || 24} months</strong>, unless an earlier
              erasure request is submitted below.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              5. Embedded Maps &amp; Bot Protection
            </h2>
            <p className="mt-2">
              Location maps are provided by Google Maps and lead forms are protected by Cloudflare
              Turnstile anti-bot verification.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              6. Request Deletion of Your Data
            </h2>
            <p className="mt-2">
              Submit the form below or email{" "}
              <a href={`mailto:${c.email}`} className="font-semibold text-[#c62828] underline">
                {c.email}
              </a>{" "}
              / call {c.phoneDisplay} to erase your inquiry records immediately.
            </p>
            <PrivacyDeletionForm />
          </section>
        </article>
      </main>
      <SiteFooter shopCard={c} brands={state.brands} settings={state.settings} />
    </>
  );
}
