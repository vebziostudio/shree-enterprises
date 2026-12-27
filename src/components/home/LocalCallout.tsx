import Link from "next/link";
import { Building2, MessageCircle, ArrowRight } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

export function LocalCallout({ whatsappDigits }: { whatsappDigits: string }) {
  const bulkWaHref = buildWhatsAppUrl(
    "Hello Shree Enterprises, I would like a bulk or institutional IT quotation for our office / school / clinic / coaching class in Kolhapur.",
    whatsappDigits
  );

  return (
    <section aria-labelledby="local-callout-heading" className="bg-[var(--bg-primary)] pb-16 sm:pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-[#0f172a] p-8 text-white shadow-xl sm:p-10">
          <div className="tricolor-bar absolute inset-x-0 top-0" aria-hidden="true" />
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Institutional &amp; Business IT Supply</span>
              </p>
              <h2 id="local-callout-heading" className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">
                Serving Kolhapur offices, clinics and schools
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-base">
                Need office PCs, class screens, Wi-Fi LAN gear, or bulk Microsoft and AVG keys?
                Ask for custom school, clinic, and business quotes today.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
              <Link
                href="/services/bulk-quotes-schools-offices-clinics"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-slate-900 hover:bg-slate-100"
              >
                <span>View Bundle Options</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href={bulkWaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#15803d] px-5 text-sm font-bold text-white hover:bg-[#166534]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Request Bulk Quote</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

