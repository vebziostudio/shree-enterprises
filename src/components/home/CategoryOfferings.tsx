import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Laptop, Cpu, Network, ShieldCheck } from "lucide-react";
import type { CategoryRecord } from "@/lib/types";
import { MotionSection } from "@/components/ui/MotionSection";
import { toHeadingId } from "@/lib/sanitize";

const ICON_MAP = {
  laptop: Laptop,
  cpu: Cpu,
  network: Network,
  shield: ShieldCheck,
};

export function CategoryOfferings({ categories }: { categories: CategoryRecord[] }) {
  const activeCategories = categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <MotionSection
      id="offerings"
      ariaLabelledBy="offerings-heading"
      className="bg-[var(--bg-primary)] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div data-gsap-reveal className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c62828]">
            What We Offer
          </p>
          <h2 id="offerings-heading" className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Complete IT Gear, PCs &amp; Software in One Store
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Browse local IT guides, top global brands, and friendly shop support in Kolhapur.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {activeCategories.map((cat) => {
            const Icon = ICON_MAP[cat.iconName] || Laptop;
            return (
              <article
                key={cat.id}
                data-gsap-reveal
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                  <Image
                    src={cat.imageUrl}
                    alt={cat.headline}
                    width={640}
                    height={400}
                    loading="lazy"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/95 text-[#c62828] shadow-md">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3
                    id={toHeadingId(cat.name, "offering")}
                    className="font-display text-xl font-bold text-slate-900"
                  >
                    {cat.name}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{cat.summary}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {cat.highlights.map((h) => (
                      <span
                        key={h}
                        className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {h}
                      </span>
                    ))}
                  </div>

                  <Link
                    href={`/${cat.slug}`}
                    className="mt-5 inline-flex min-h-[44px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold text-slate-900 transition-colors group-hover:border-[#c62828] group-hover:bg-[#c62828] group-hover:text-white"
                  >
                    Explore {cat.name}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </MotionSection>
  );
}
