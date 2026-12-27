import Link from "next/link";
import { ChevronDown, UserCheck, Calendar } from "lucide-react";
import type { BrandRecord, FaqItem, ShopCardConfig } from "@/lib/types";
import { toHeadingId } from "@/lib/sanitize";

const CATEGORY_LABELS: Record<string, string> = {
  computers: "Computers & Laptops",
  hardware: "Hardware & Peripherals",
  networking: "Networking",
  software: "Software & Security",
};

export function FaqSection({
  faqs,
  brands = [],
  shopCard,
  lastUpdatedIso = "2026-12-24",
  showAllLink = true,
}: {
  faqs: FaqItem[];
  brands?: BrandRecord[];
  shopCard?: ShopCardConfig;
  lastUpdatedIso?: string;
  showAllLink?: boolean;
}) {
  const activeFaqs = faqs.filter((f) => f.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const activeBrands = brands.filter((b) => b.isActive).sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <section id="faq" aria-labelledby="faq-heading" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c62828]">
            Quick Answers
          </p>
          <h2
            id="faq-heading"
            className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
          >
            Frequently Asked Questions
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Plain answers for Kolhapur buyers, students, clinics, and office teams.
          </p>
        </div>

        <div className="mt-10 space-y-4">
          {activeFaqs.map((faq) => {
            const isQ5 =
              faq.id === "faq-5" || /which (it|computer).*brands/i.test(faq.question);

            return (
              <article
                key={faq.id}
                className="rounded-2xl border border-slate-200 bg-[var(--bg-primary)] p-5 shadow-xs"
              >
                <h3
                  id={toHeadingId(faq.question, "faq-q")}
                  className="font-display text-base font-bold text-slate-900"
                >
                  {faq.question}
                </h3>
                <p
                  data-speakable={faq.isSpeakable ? "true" : undefined}
                  className="speakable-answer mt-2 text-sm leading-relaxed text-slate-700"
                >
                  {faq.answer}
                </p>

                {isQ5 && activeBrands.length > 0 && (
                  <details className="group mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-800 [&::-webkit-details-marker]:hidden">
                      <span>View 12 Partner Brand Comparison Table</span>
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-slate-600 transition-transform duration-200 group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="overflow-x-auto border-t border-slate-200">
                      <table
                        id="brand-comparison-table"
                        className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm"
                      >
                        <caption className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-xs font-bold text-slate-700">
                          12 technology brands at Shree Enterprises in Kolhapur.
                        </caption>
                        <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                          <tr>
                            <th scope="col" className="px-4 py-2.5">
                              Brand
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              Category
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              Main Products
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {activeBrands.map((b) => (
                            <tr key={b.slug} className="hover:bg-slate-50/80">
                              <td className="px-4 py-2.5 font-bold text-slate-900">
                                <Link
                                  href={`/brands/${b.slug}`}
                                  className="inline-flex min-h-[24px] min-w-[24px] items-center text-[#c62828] hover:underline"
                                >
                                  {b.name}
                                </Link>
                              </td>
                              <td className="px-4 py-2.5 text-slate-700">
                                {b.categories.map((c) => CATEGORY_LABELS[c] || c).join(", ")}
                              </td>
                              <td className="px-4 py-2.5 text-slate-600">
                                {b.productTypes.join(", ")}.
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}
              </article>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
            <span>
              By{" "}
              <Link
                href="/about"
                rel="author"
                className="inline-flex min-h-[24px] items-center font-bold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-[#c62828]"
              >
                {shopCard?.ownerName || "Amit Gadgil"}
              </Link>{" "}
              · Reviewed by {shopCard?.ownerName || "Amit Gadgil"},{" "}
              {shopCard?.ownerTitle || "Business Head"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>
              Last updated:{" "}
              <time dateTime={lastUpdatedIso} className="font-semibold text-slate-800">
                {lastUpdatedIso}
              </time>
            </span>
          </div>
        </div>

        {showAllLink && (
          <div className="mt-8 text-center">
            <Link
              href="/faq"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-900 hover:bg-slate-50"
            >
              Browse Full Shree Enterprises Buyer FAQ Directory
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
