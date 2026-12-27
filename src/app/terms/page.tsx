import type { Metadata } from "next";
import { readCmsState } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const metadata: Metadata = buildPageMetadata({
  title: "Terms of Service & Policies | Shree Enterprises Kolhapur",
  description:
    "Review Shree Enterprises Kolhapur Terms of Service covering website usage, official brand warranties, trademark notices, liability limits, and local pricing.",
  path: "/terms",
});

export default async function TermsPage() {
  const state = await readCmsState();
  const c = state.shopCard;

  return (
    <>
      <SiteHeader shopCard={c} />
      <main id="main-content" className="pt-20">
        <section className="bg-[#0b1220] py-12 text-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl">Terms of Service</h1>
            <p className="mt-2 text-sm text-slate-300">
              Effective Date: December 24, 2026 · {c.businessName}, {c.city}
            </p>
          </div>
        </section>

        <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-700 sm:px-6 lg:px-8">
          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              1. Storefront &amp; Quotations
            </h2>
            <p className="mt-2">
              This website provides informational details regarding {c.businessName}, located at{" "}
              {c.streetAddress}, {c.city} {c.postalCode}. Final stock confirmation, hardware specs,
              and commercial pricing are provided directly via phone, WhatsApp, email, or in-store
              quotation.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              2. Acceptable Use
            </h2>
            <p className="mt-2">
              You agree to use this website solely for lawful personal or business hardware,
              networking, and software inquiries. Automated scraping, spam submissions,
              unauthorized access attempts against administrative endpoints, or submission of
              malicious payloads is strictly prohibited.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              3. Warranties &amp; Software Licensing
            </h2>
            <p className="mt-2">{state.settings.warrantyPolicyText}</p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              4. Trademarks &amp; Intellectual Property
            </h2>
            <p className="mt-2">
              All partner brand names and logos (Dell, HP, Lenovo, Intel, BenQ, Logitech,
              Microsoft, Compaq, D-Link, Creative, AVG, and Cisco Systems) remain the registered
              trademarks of their respective owners. Shree Enterprises is an AVG Authorized
              Reseller. Website copy, original brand assets, and layout remain the property of{" "}
              {c.businessName}.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              5. Limitation of Liability
            </h2>
            <p className="mt-2">
              To the maximum extent permitted by applicable Indian law, {c.businessName} provides
              website specifications and stock summaries on an informational &ldquo;as-is&rdquo;
              basis and is not liable for indirect or consequential damages arising from reliance
              on unconfirmed website text prior to direct store verification.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-slate-900">
              6. Governing Law &amp; Jurisdiction
            </h2>
            <p className="mt-2">
              Governed by the laws of India with exclusive jurisdiction in Kolhapur, Maharashtra.
              For support or notices, contact{" "}
              <a href={`mailto:${c.email}`} className="font-semibold text-[#c62828] underline">
                {c.email}
              </a>{" "}
              or {c.phoneDisplay}.
            </p>
          </section>
        </article>
      </main>
      <SiteFooter shopCard={c} brands={state.brands} settings={state.settings} />
    </>
  );
}
