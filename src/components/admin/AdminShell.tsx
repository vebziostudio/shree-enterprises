"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Film,
  CreditCard,
  ShieldCheck,
  Package,
  Image as ImageIcon,
  HelpCircle,
  Inbox,
  Settings,
  BookOpen,
  ExternalLink,
  LogOut,
  Menu,
  X,
  Search,
  Laptop,
  ChevronRight,
  MonitorSmartphone,
} from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";
import type { UserRole } from "@/lib/types";

interface NavItemDef {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItemDef[] = [
  { path: "", label: "Dashboard", icon: LayoutDashboard, roles: ["owner", "editor", "content_viewer"] },
  { path: "/hero-media", label: "Hero Background Media", icon: Film, roles: ["owner", "editor", "content_viewer"] },
  { path: "/shop-card", label: "Shop Card & Hours", icon: CreditCard, roles: ["owner", "editor", "content_viewer"] },
  { path: "/trust-badges", label: "Trust Badges & Docs", icon: ShieldCheck, roles: ["owner", "editor", "content_viewer"] },
  { path: "/catalog", label: "Products & Brands", icon: Package, roles: ["owner", "editor", "content_viewer"] },
  { path: "/gallery", label: "Visual Gallery", icon: ImageIcon, roles: ["owner", "editor", "content_viewer"] },
  { path: "/faqs", label: "FAQs & Schema", icon: HelpCircle, roles: ["owner", "editor", "content_viewer"] },
  { path: "/leads", label: "Customer Inquiries", icon: Inbox, roles: ["owner", "lead_handler"] },
  { path: "/settings", label: "Settings, Users & Audit", icon: Settings, roles: ["owner"] },
  { path: "/guide", label: "Staff Admin Guide", icon: BookOpen, roles: ["owner", "editor", "content_viewer", "lead_handler"] },
];

interface ActiveSessionInfo {
  id: string;
  ipAddress: string;
  deviceLabel: string;
  createdAt: string;
  lastActivityAt: string;
  isCurrent: boolean;
}

interface SearchResult {
  type: string;
  title: string;
  subtitle: string;
  href: string;
}

const ROLE_LABELS: Record<UserRole, string> = {
  owner: "Owner",
  editor: "Editor",
  content_viewer: "Content Viewer",
  lead_handler: "Lead Handler",
};

export function AdminShell({
  basePath,
  role,
  userEmail,
  title,
  subtitle,
  breadcrumbs,
  children,
}: {
  basePath: string;
  role: UserRole;
  userEmail: string;
  title: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  children: React.ReactNode;
}) {
  const rawPathname = usePathname() || "";
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Global search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  // Active sessions modal
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [sessions, setSessions] = useState<ActiveSessionInfo[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const cleanBase = basePath.replace(/\/$/, "");
  // Proxy rewrites external ADMIN_ROUTE_PATH requests to /portal-internal/* during SSR;
  // normalize so server and client hydration evaluate identical nav & breadcrumb state.
  const pathname = rawPathname.startsWith("/portal-internal")
    ? `${cleanBase}${rawPathname.slice("/portal-internal".length)}`
    : rawPathname;
  const allowedItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      return;
    }
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await adminFetch(
          `/api/admin/search?q=${encodeURIComponent(searchQuery.trim())}`
        );
        if (res.ok) {
          const data = (await res.json()) as { results?: SearchResult[] };
          setSearchResults(data.results || []);
        }
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadSessions = async () => {
    setSessionsOpen(true);
    setLoadingSessions(true);
    try {
      const res = await adminFetch("/api/admin/auth/sessions");
      if (res.ok) {
        const data = (await res.json()) as { sessions?: ActiveSessionInfo[] };
        setSessions(data.sessions || []);
      }
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleRevokeSession = async (id: string) => {
    const res = await adminFetch(`/api/admin/auth/sessions?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = (await res.json()) as { loggedOutCurrent?: boolean };
      if (data.loggedOutCurrent) {
        router.push(`${cleanBase}/login`);
        router.refresh();
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const handleLogoutEverywhere = async () => {
    await adminFetch("/api/admin/auth/sessions?all=true", { method: "DELETE" });
    router.push(`${cleanBase}/login`);
    router.refresh();
  };

  const handleLogout = async () => {
    await adminFetch("/api/admin/auth/logout", { method: "POST" });
    router.push(`${cleanBase}/login`);
    router.refresh();
  };

  const currentNav = allowedItems.find(
    (item) => `${cleanBase}${item.path}` === pathname.replace(/\/$/, "")
  );

  const resolvedBreadcrumbs = breadcrumbs || [
    { label: "Dashboard", href: role === "lead_handler" ? `${cleanBase}/leads` : cleanBase },
    ...(currentNav && currentNav.path !== "" ? [{ label: currentNav.label }] : []),
  ];

  const navContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto bg-[#0b1220] p-4 text-white">
      <div>
        <div className="flex items-center gap-2.5 border-b border-slate-800 pb-4">
          <img
            src="/assets/icons/logo-mark.svg"
            alt="Shree Enterprises logo"
            width={34}
            height={34}
            className="h-8 w-8 rounded-lg bg-white p-0.5"
          />
          <div>
            <p className="font-display text-sm font-extrabold tracking-tight">SHREE CMS</p>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              {ROLE_LABELS[role]} access
            </p>
          </div>
        </div>

        <nav className="mt-4 space-y-1.5" aria-label="Admin navigation">
          {allowedItems.map((item) => {
            const Icon = item.icon;
            const href = `${cleanBase}${item.path}`;
            const normalizedPath = pathname.replace(/\/$/, "");
            const active = normalizedPath === href;
            return (
              <Link
                key={href}
                href={href}
                prefetch={true}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#c62828] text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-slate-800 pt-4">
        <div className="rounded-xl bg-slate-900/90 px-3 py-2 text-[11px] text-slate-300">
          <p className="truncate font-semibold text-white">{userEmail}</p>
          <p className="uppercase text-emerald-400">MFA Verified · {ROLE_LABELS[role]}</p>
        </div>

        <button
          type="button"
          onClick={loadSessions}
          className="flex min-h-[40px] w-full items-center gap-2 rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <MonitorSmartphone className="h-3.5 w-3.5" aria-hidden={true} />
          <span>Active Sessions</span>
        </button>

        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[40px] items-center justify-between rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <span>View Live Website</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-red-300 hover:bg-red-950/60"
        >
          <LogOut className="h-4 w-4" aria-hidden={true} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 shrink-0">{navContent}</div>
          <button
            type="button"
            aria-label="Close navigation drawer"
            className="flex-1 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label="Toggle admin menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 lg:hidden"
              >
                {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
              </button>
              <div>
                <nav aria-label="Breadcrumb" className="mb-1 flex flex-wrap items-center gap-1 text-xs text-slate-500">
                  {resolvedBreadcrumbs.map((bc, idx) => (
                    <React.Fragment key={bc.label}>
                      {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-400" aria-hidden="true" />}
                      {bc.href ? (
                        <Link href={bc.href} className="inline-flex min-h-[28px] items-center font-semibold hover:text-[#c62828]">
                          {bc.label}
                        </Link>
                      ) : (
                        <span className="font-semibold text-slate-700">{bc.label}</span>
                      )}
                    </React.Fragment>
                  ))}
                </nav>
                <h1 className="font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
                  {title}
                </h1>
                {subtitle && <p className="text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1 sm:w-64 sm:flex-initial">
                <label htmlFor="admin-global-search" className="sr-only">
                  Search products, FAQs, inquiries, or media
                </label>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  id="admin-global-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    if (val.trim().length < 2) {
                      setSearchResults([]);
                      setSearching(false);
                    }
                  }}
                  aria-label="Search across CMS"
                  className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 focus:border-[#c62828] focus:bg-white focus:outline-none"
                />
                {(searchResults.length > 0 || searching) && (
                  <div className="absolute right-0 top-11 z-40 w-full min-w-[280px] rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                    {searching ? (
                      <p className="px-3 py-2 text-xs text-slate-500">Searching...</p>
                    ) : (
                      <ul className="max-h-72 space-y-1 overflow-y-auto">
                        {searchResults.map((res, idx) => (
                          <li key={`${res.href}-${idx}`}>
                            <Link
                              href={res.href}
                              onClick={() => {
                                setSearchQuery("");
                                setSearchResults([]);
                              }}
                              className="block rounded-lg px-3 py-2 text-xs hover:bg-slate-100"
                            >
                              <span className="font-bold text-[#c62828]">{res.type}:</span>{" "}
                              <span className="font-semibold text-slate-900">{res.title}</span>
                              <p className="truncate text-[11px] text-slate-500">{res.subtitle}</p>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-700 sm:inline-flex">
                Role: {ROLE_LABELS[role]}
              </span>
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-8">
          {children}
        </main>
      </div>

      {sessionsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="active-sessions-title"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/70 p-4"
          onClick={() => setSessionsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="active-sessions-title" className="font-display text-base font-bold text-slate-900">
                Active Admin Sessions ({sessions.length})
              </h2>
              <button
                type="button"
                onClick={() => setSessionsOpen(false)}
                aria-label="Close active sessions dialog"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Sessions expire automatically after 30 minutes of inactivity or 8 hours total.
            </p>

            <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto">
              {loadingSessions ? (
                <p className="text-xs text-slate-500">Loading active sessions...</p>
              ) : sessions.length === 0 ? (
                <p className="text-xs text-slate-500">No active sessions found.</p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                      <div>
                        <p className="font-bold text-slate-900">
                          {s.deviceLabel}{" "}
                          {s.isCurrent && (
                            <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800">
                              Current
                            </span>
                          )}
                        </p>
                        <p className="text-slate-500">
                          IP: <span className="font-mono">{s.ipAddress}</span> · Active{" "}
                          {s.lastActivityAt.slice(0, 16).replace("T", " ")}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s.id)}
                      className="rounded-lg border border-red-200 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                    >
                      Revoke
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleLogoutEverywhere}
                className="min-h-[40px] rounded-xl bg-[#c62828] px-4 text-xs font-bold text-white hover:bg-[#b71c1c]"
              >
                Log Out Everywhere
              </button>
              <button
                type="button"
                onClick={() => setSessionsOpen(false)}
                className="min-h-[40px] rounded-xl border border-slate-300 px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
