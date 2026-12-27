import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { HeroSection } from "@/components/home/HeroSection";
import { readCmsState } from "@/lib/db";
import { requirePortalSession } from "@/lib/portal-guard";

export const dynamic = "force-dynamic";

export default async function PortalPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ heroId?: string }>;
}) {
  const { basePath } = await requirePortalSession(
    ["owner", "editor", "content_viewer"],
    "hero:read"
  );
  const { heroId } = await searchParams;
  const state = await readCmsState();

  const selected = state.heroMedia.find((h) => h.id === heroId && !h.deletedAt);
  const previewList = selected
    ? [selected]
    : state.heroMedia.filter((h) => !h.deletedAt).slice(0, 1);

  return (
    <div className="min-h-screen bg-[#0b1220]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 py-3 text-xs text-white">
        <div className="flex items-center gap-3">
          <Link
            href={`${basePath}/hero-media`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 font-bold text-white hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Hero Media Manager</span>
          </Link>
          <span className="rounded-full bg-amber-500/20 px-3 py-1 font-bold text-amber-300">
            Unpublished Draft Preview Mode
          </span>
        </div>
        {selected && (
          <span className="text-slate-300">
            Previewing: <strong>{selected.title}</strong> ({selected.seasonTag} · {selected.status})
          </span>
        )}
      </div>

      <HeroSection
        heroMedia={previewList}
        activeSeason={selected?.seasonTag || "Default"}
        shopCard={state.shopCard}
        trustBadges={state.trustBadges}
      />
    </div>
  );
}

