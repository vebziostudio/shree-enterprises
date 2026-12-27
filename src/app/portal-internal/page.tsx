import Link from "next/link";
import {
  Film,
  ShieldCheck,
  Inbox,
  Image as ImageIcon,
  CreditCard,
  Settings,
  AlertTriangle,
  Plus,
  CalendarClock,
  Activity,
  HelpCircle,
  Package,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { readCmsState } from "@/lib/db";
import { getServerNowMs, resolveActiveHeroMedia } from "@/lib/media-scheduler";
import { requirePortalSession } from "@/lib/portal-guard";

export const dynamic = "force-dynamic";

export default async function PortalDashboardPage() {
  const { session, basePath } = await requirePortalSession(
    ["owner", "editor", "content_viewer"],
    "dashboard:view"
  );
  const state = await readCmsState();
  const nowMs = getServerNowMs();
  const in14DaysMs = nowMs + 14 * 24 * 60 * 60 * 1000;
  const in30DaysMs = nowMs + 30 * 24 * 60 * 60 * 1000;

  const activeHeroItems = state.heroMedia.filter((m) => !m.deletedAt);
  const resolvedHero = resolveActiveHeroMedia(activeHeroItems);
  const draftHeroCount = activeHeroItems.filter((m) => m.status === "draft").length;

  const upcomingSeasonal = activeHeroItems.filter((m) => {
    if (m.seasonTag === "Default" || !m.isActive) return false;
    const startMs = m.startDate ? Date.parse(m.startDate) : NaN;
    const endMs = m.endDate ? Date.parse(m.endDate) : NaN;
    return (
      (!Number.isNaN(startMs) && startMs >= nowMs && startMs <= in14DaysMs) ||
      (!Number.isNaN(endMs) && endMs >= nowMs && endMs <= in14DaysMs)
    );
  });

  const activeBadges = state.trustBadges.filter((b) => !b.deletedAt);
  const verifiedBadgesCount = activeBadges.filter((b) => b.isVerified).length;
  const expiringBadges = activeBadges.filter((b) => {
    if (!b.validUntil) return false;
    const expMs = Date.parse(b.validUntil);
    return !Number.isNaN(expMs) && expMs <= in30DaysMs;
  });

  const activeGallery = state.gallery.filter((g) => !g.deletedAt);
  const starterGalleryCount = activeGallery.filter((g) => g.isDemo).length;
  const missingAltCount =
    activeHeroItems.filter((h) => !h.altText.trim()).length +
    activeGallery.filter((g) => !g.altText.trim()).length +
    state.products.filter((p) => !p.deletedAt && !p.altText.trim()).length;

  const activeLeads = state.leads.filter((l) => !l.deletedAt);
  const leadCounts = {
    new: activeLeads.filter((l) => l.status === "new").length,
    contacted: activeLeads.filter((l) => l.status === "contacted").length,
    quoted: activeLeads.filter((l) => l.status === "quoted").length,
    closed: activeLeads.filter((l) => l.status === "closed").length,
    spam: activeLeads.filter((l) => l.status === "spam").length,
  };

  const pendingTrustStats = state.settings.trustCounters.filter((c) => !c.isVerified).length;
  const hasHours = Boolean(state.shopCard.openingHours);
  const isReadOnly = session.role === "content_viewer";

  const tiles = [
    {
      href: `${basePath}/hero-media`,
      title: "Hero Background Media",
      value: `${resolvedHero.items.length} live · ${draftHeroCount} drafts`,
      note: "Seasonal schedules, video & desktop/mobile crops",
      icon: Film,
    },
    {
      href: `${basePath}/trust-badges`,
      title: "Trust Badges & Certificates",
      value: `${verifiedBadgesCount} / ${activeBadges.length} verified`,
      note:
        expiringBadges.length > 0
          ? `${expiringBadges.length} certificate(s) expiring within 30 days`
          : "Manage private authorization documents",
      icon: ShieldCheck,
    },
    {
      href: `${basePath}/catalog`,
      title: "Products & Brands",
      value: `${state.products.filter((p) => !p.deletedAt).length} products`,
      note: `${state.brands.filter((b) => !b.deletedAt).length} partner brands`,
      icon: Package,
    },
    {
      href: `${basePath}/gallery`,
      title: "Visual Gallery",
      value: `${activeGallery.length} photos`,
      note:
        starterGalleryCount > 0
          ? `${starterGalleryCount} starter photos awaiting store upload`
          : "All gallery photos verified",
      icon: ImageIcon,
    },
    {
      href: `${basePath}/shop-card`,
      title: "Shop Card & Hours",
      value: hasHours ? "Hours set" : "Hours needed",
      note: "Edit Amit Gadgil digital card, QR & timings",
      icon: CreditCard,
    },
  ];

  if (session.role === "owner") {
    tiles.push(
      {
        href: `${basePath}/leads`,
        title: "Encrypted Inquiries",
        value: `${activeLeads.length} total (${leadCounts.new} new)`,
        note: `Contacted: ${leadCounts.contacted} · Quoted: ${leadCounts.quoted} · Closed: ${leadCounts.closed}`,
        icon: Inbox,
      },
      {
        href: `${basePath}/settings`,
        title: "Security, Users & DPDP",
        value: `${pendingTrustStats} stats unverified`,
        note: "IP allowlist, staff RBAC, SEO & audit logs",
        icon: Settings,
      }
    );
  }

  return (
    <AdminShell
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      title="Shree Enterprises CMS Dashboard"
      subtitle="Manage storefront media, verified credentials, products, FAQs, and encrypted inquiries."
    >
      {/* Quick Actions */}
      {!isReadOnly && (
        <section aria-label="Quick actions" className="mb-6 flex flex-wrap gap-2.5">
          <Link
            href={`${basePath}/catalog`}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#c62828] px-4 text-xs font-bold text-white shadow-xs hover:bg-[#b71c1c]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Product</span>
          </Link>
          <Link
            href={`${basePath}/hero-media`}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0f172a] px-4 text-xs font-bold text-white shadow-xs hover:bg-slate-800"
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            <span>Upload Hero Media</span>
          </Link>
          <Link
            href={`${basePath}/faqs`}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-900 hover:bg-slate-50"
          >
            <HelpCircle className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
            <span>Add FAQ</span>
          </Link>
          {session.role === "owner" && (
            <Link
              href={`${basePath}/leads`}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-900 hover:bg-slate-50"
            >
              <Inbox className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
              <span>View Inquiries ({leadCounts.new} unread)</span>
            </Link>
          )}
        </section>
      )}

      {/* Summary Cards & Live Site Status */}
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Activity className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>Live Site Status</span>
          </div>
          <p className="mt-2 font-display text-lg font-extrabold text-slate-900">
            Active Hero Set: {resolvedHero.activeSeason} ({resolvedHero.items.length} item
            {resolvedHero.items.length === 1 ? "" : "s"})
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Last publish:{" "}
            <strong>
              {state.settings.lastPublishedAt
                ? state.settings.lastPublishedAt.slice(0, 19).replace("T", " ")
                : "Initial seed state"}
            </strong>
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Homepage cache:{" "}
            <strong
              className={
                state.settings.lastCacheRefreshOk === false
                  ? "text-red-700"
                  : "text-emerald-700"
              }
            >
              {state.settings.lastCacheRefreshAt
                ? `Refreshed ${state.settings.lastCacheRefreshAt.slice(0, 19).replace("T", " ")}`
                : "ISR active (60s)"}
            </strong>
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <CalendarClock className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
            <span>Upcoming Seasonal Media (14 Days)</span>
          </div>
          {upcomingSeasonal.length === 0 ? (
            <p className="mt-2 text-xs text-slate-600">
              No scheduled seasonal hero media changes in the next 14 days. Currently showing{" "}
              <strong>{resolvedHero.activeSeason}</strong>.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
              {upcomingSeasonal.slice(0, 3).map((item) => (
                <li key={item.id} className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                  <strong>{item.seasonTag}:</strong> {item.title} ({item.startDate?.slice(0, 10) || "Now"} –{" "}
                  {item.endDate?.slice(0, 10) || "Ongoing"})
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span>Items Needing Attention</span>
          </div>
          <ul className="mt-2 space-y-1 text-xs text-slate-700">
            <li>
              Expiring / expired certificates: <strong>{expiringBadges.length}</strong>
            </li>
            <li>
              Media / products missing alt text: <strong>{missingAltCount}</strong>
            </li>
            <li>
              Unpublished hero drafts: <strong>{draftHeroCount}</strong>
            </li>
            {session.role === "owner" && (
              <li>
                Unread customer inquiries: <strong>{leadCounts.new}</strong>
              </li>
            )}
          </ul>
        </section>
      </div>

      {/* Main Module Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <Link
              key={t.href}
              href={t.href}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#c62828] hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white group-hover:bg-[#c62828]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                  {t.value}
                </span>
              </div>
              <h2 className="mt-4 font-display text-base font-bold text-slate-900">
                {t.title}
              </h2>
              <p className="mt-1 text-xs text-slate-500">{t.note}</p>
            </Link>
          );
        })}
      </div>

      <section className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6">
        <div className="flex items-center gap-2 text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-700" aria-hidden="true" />
          <h2 className="font-display text-base font-bold">
            Client Verification &amp; Store Assets Checklist
          </h2>
        </div>
        <p className="mt-1 text-xs text-amber-800">
          Unverified figures remain hidden on the public website until confirmed by the Owner.
        </p>
        <ul className="mt-4 grid gap-2.5 text-xs text-slate-800 sm:grid-cols-2">
          <li className="rounded-xl border border-amber-200 bg-white px-3.5 py-2.5">
            <strong>Starter Showroom Media ({starterGalleryCount} items):</strong> Upload authentic photos of 3rd Lane Rajarampuri store via{" "}
            <Link href={`${basePath}/gallery`} className="font-bold text-[#c62828] underline">
              Gallery
            </Link>{" "}
            &amp;{" "}
            <Link href={`${basePath}/hero-media`} className="font-bold text-[#c62828] underline">
              Hero Media
            </Link>.
          </li>
          <li className="rounded-xl border border-amber-200 bg-white px-3.5 py-2.5">
            <strong>Store Opening Hours:</strong> {hasHours ? "Configured." : "Not yet published."}{" "}
            <Link href={`${basePath}/shop-card`} className="font-bold text-[#c62828] underline">
              Open Shop Card
            </Link>
          </li>
          <li className="rounded-xl border border-amber-200 bg-white px-3.5 py-2.5">
            <strong>Brand &amp; Trust Certificates:</strong> {verifiedBadgesCount} verified badge(s) active. Attach dealer certificates via{" "}
            <Link href={`${basePath}/trust-badges`} className="font-bold text-[#c62828] underline">
              Trust Badges
            </Link>.
          </li>
          <li className="rounded-xl border border-amber-200 bg-white px-3.5 py-2.5">
            <strong>Trust Bar Numbers:</strong> {pendingTrustStats} counter(s) hidden pending verified client numbers.{" "}
            {session.role === "owner" && (
              <Link href={`${basePath}/settings`} className="font-bold text-[#c62828] underline">
                Verify Stats
              </Link>
            )}
          </li>
        </ul>
      </section>
    </AdminShell>
  );
}
