"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Filter,
  Globe,
  KeyRound,
  LockOpen,
  Megaphone,
  Plus,
  Save,
  Shield,
  Sparkles,
  Trash2,
  Unlock,
  UserPlus,
  Users,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { SettingsRecycleBin } from "@/components/admin/SettingsRecycleBin";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { PaginationBar } from "@/components/admin/ui/PaginationBar";
import { adminFetch } from "@/lib/admin-fetch";
import { ALL_PERMISSIONS } from "@/lib/rbac";
import { DEFAULT_PAGE_SIZE } from "@/lib/constants";
import { suggestPageSeo } from "@/lib/product-seo";
import type { RecycledItemSummary } from "@/lib/product-dedupe";
import type {
  AnnouncementConfig,
  AuditLogEntry,
  DeletionRequestRecord,
  HolidayClosure,
  PageSeoOverride,
  PermissionKey,
  SiteSettings,
  UserRole,
} from "@/lib/types";

export interface StaffUserSessionSummary {
  id: string;
  deviceLabel: string;
  ipAddress: string;
  lastActivityAt: string;
}

export interface SafeStaffUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  customPermissions?: PermissionKey[] | null;
  totpEnabled: boolean;
  isActive: boolean;
  isLocked?: boolean;
  lastLoginAt: string | null;
  activeSessions?: StaffUserSessionSummary[];
}

export interface ServerIntegrationStatus {
  turnstileConfigured: boolean;
  ga4Configured: boolean;
  gtmConfigured: boolean;
  sentryConfigured: boolean;
  alertWebhookConfigured: boolean;
  emailAlertsConfigured: boolean;
  storageProvider: string;
}

export function SettingsManager({
  basePath,
  role,
  userEmail,
  initialSettings,
  initialPageSeo,
  initialAnnouncements,
  initialDeletionRequests,
  initialAuditLogs,
  initialAuditTotal,
  initialUsers,
  initialRecycledItems = [],
  integrationStatus,
}: {
  basePath: string;
  role: UserRole;
  userEmail: string;
  initialSettings: SiteSettings;
  initialPageSeo: PageSeoOverride[];
  initialAnnouncements: AnnouncementConfig[];
  initialDeletionRequests: DeletionRequestRecord[];
  initialAuditLogs: AuditLogEntry[];
  initialAuditTotal: number;
  initialUsers: SafeStaffUser[];
  initialRecycledItems?: RecycledItemSummary[];
  integrationStatus: ServerIntegrationStatus;
}) {
  const [activeTab, setActiveTab] = useState<
    "general" | "seo" | "security" | "users" | "recycle" | "audit"
  >("general");

  const [settings, setSettings] = useState<SiteSettings>(initialSettings);
  const [pageSeo, setPageSeo] = useState<PageSeoOverride[]>(initialPageSeo);
  const [allowlistText, setAllowlistText] = useState(
    (initialSettings.adminIpAllowlist || []).join(", ")
  );
  const [recipientsText, setRecipientsText] = useState(
    (initialSettings.notificationRecipients || []).join(", ")
  );
  const [announcements, setAnnouncements] = useState<AnnouncementConfig[]>(
    initialAnnouncements
  );
  const [users, setUsers] = useState<SafeStaffUser[]>(initialUsers);

  // Holiday form
  const [holDate, setHolDate] = useState("");
  const [holLabel, setHolLabel] = useState("");
  const [holNote, setHolNote] = useState("");

  // Announcement form
  const [annTitle, setAnnTitle] = useState("");
  const [annText, setAnnText] = useState("");
  const [annCtaLabel, setAnnCtaLabel] = useState("Chat on WhatsApp");
  const [annCtaHref, setAnnCtaHref] = useState("/contact");
  const [annStart, setAnnStart] = useState("");
  const [annEnd, setAnnEnd] = useState("");

  // Password change & recovery codes
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState<string[] | null>(null);

  // New staff user
  const [staffEmail, setStaffEmail] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState<UserRole>("editor");
  const [useCustomPerms, setUseCustomPerms] = useState(false);
  const [customPerms, setCustomPerms] = useState<PermissionKey[]>([]);
  const [editingPermsUser, setEditingPermsUser] = useState<SafeStaffUser | null>(null);
  const [removeUserTarget, setRemoveUserTarget] = useState<SafeStaffUser | null>(null);

  // Audit log filter + pagination
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(initialAuditLogs);
  const [auditTotal, setAuditTotal] = useState(initialAuditTotal);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(
    Math.max(1, Math.ceil(initialAuditTotal / DEFAULT_PAGE_SIZE))
  );
  const [auditAction, setAuditAction] = useState("");
  const [auditOutcome, setAuditOutcome] = useState("");
  const [auditActor, setAuditActor] = useState("");
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [auditQuery, setAuditQuery] = useState("");

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const fetchAuditLogs = useCallback(
    async (targetPage = auditPage) => {
      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("pageSize", String(DEFAULT_PAGE_SIZE));
      if (auditAction) params.set("action", auditAction);
      if (auditOutcome) params.set("outcome", auditOutcome);
      if (auditActor.trim()) params.set("actor", auditActor.trim());
      if (auditFrom) params.set("from", auditFrom);
      if (auditTo) params.set("to", auditTo);
      if (auditQuery.trim()) params.set("q", auditQuery.trim());

      const res = await adminFetch(`/api/admin/audit-logs?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          logs: AuditLogEntry[];
          total: number;
          page: number;
          totalPages: number;
        };
        setAuditLogs(data.logs);
        setAuditTotal(data.total);
        setAuditPage(data.page);
        setAuditTotalPages(data.totalPages);
      }
    },
    [auditPage, auditAction, auditOutcome, auditActor, auditFrom, auditTo, auditQuery]
  );

  useEffect(() => {
    if (activeTab !== "audit") return;
    const t = window.setTimeout(() => {
      void fetchAuditLogs(1);
    }, 200);
    return () => window.clearTimeout(t);
  }, [activeTab, auditAction, auditOutcome, auditActor, auditFrom, auditTo, auditQuery, fetchAuditLogs]);

  const reloadSettingsUsers = async () => {
    const res = await adminFetch("/api/admin/settings");
    if (res.ok) {
      const data = (await res.json()) as { users?: SafeStaffUser[] };
      if (data.users) setUsers(data.users);
    }
  };

  const handleSaveGeneralAndSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);

    const parsedAllowlist = allowlistText
      .split(/[,\n\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedRecipients = recipientsText
      .split(/[,\n\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await adminFetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settings: {
          trustCounters: settings.trustCounters,
          holidayClosures: settings.holidayClosures,
          socialLinks: settings.socialLinks,
          googleBusinessProfileUrl: settings.googleBusinessProfileUrl,
          googleReviewCount: settings.googleReviewCount,
          googleReviewRating: settings.googleReviewRating,
          warrantyPolicyText: settings.warrantyPolicyText,
          pricingPolicyText: settings.pricingPolicyText,
          whatsappAutoReplyTemplate: settings.whatsappAutoReplyTemplate,
          notificationRecipients: parsedRecipients,
          adminIpAllowlist: parsedAllowlist,
          leadRetentionMonths: settings.leadRetentionMonths,
        },
        announcements,
        pageSeo,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setErr(data.error || "Could not save settings.");
    } else {
      setMsg("Saved settings, announcements, SEO overrides, and refreshed site cache.");
    }
  };

  const handleAddHoliday = () => {
    if (!holDate || !holLabel.trim()) return;
    const entry: HolidayClosure = {
      date: holDate,
      label: holLabel.trim(),
      note: holNote.trim() || undefined,
    };
    setSettings((prev) => ({
      ...prev,
      holidayClosures: [...(prev.holidayClosures || []), entry],
    }));
    setHolDate("");
    setHolLabel("");
    setHolNote("");
  };

  const handleAddAnnouncement = () => {
    if (!annText.trim()) return;
    setAnnouncements((prev) => [
      ...prev,
      {
        id: `ann-${Date.now()}`,
        title: (annTitle.trim() || annText.trim()).slice(0, 60),
        message: annText.trim(),
        ctaLabel: annCtaLabel.trim() || "Learn More",
        ctaHref: annCtaHref.trim() || "/contact",
        displayType: "banner",
        startDate: annStart || null,
        endDate: annEnd || null,
        isActive: true,
      },
    ]);
    setAnnTitle("");
    setAnnText("");
    setAnnStart("");
    setAnnEnd("");
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await adminFetch("/api/admin/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setErr(data.error || "Password update failed.");
    } else {
      setCurrentPassword("");
      setNewPassword("");
      setMsg("Password rotated cleanly and all prior sessions invalidated.");
    }
  };

  const handleRegenerateRecovery = async () => {
    setErr(null);
    const res = await adminFetch("/api/admin/auth/totp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "regenerate_recovery" }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      recoveryCodes?: string[];
      error?: string;
    };
    if (res.ok && data.recoveryCodes) {
      setFreshRecoveryCodes(data.recoveryCodes);
      setMsg("Generated 8 fresh single-use MFA recovery codes. Save them offline now.");
    } else {
      setErr(data.error || "Could not regenerate recovery codes.");
    }
  };

  const handleRotateLeadKeys = async () => {
    setErr(null);
    const res = await adminFetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rotateEncryptionKey: true }),
    });
    if (res.ok) {
      setMsg("Re-encrypted customer inquiry records cleanly under active key version.");
    } else {
      setErr("Key rotation failed.");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await adminFetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        newUser: {
          email: staffEmail.trim(),
          name: staffName.trim(),
          password: staffPassword,
          role: staffRole,
          ...(useCustomPerms ? { customPermissions: customPerms } : {}),
        },
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setErr(data.error || "Could not create user.");
    } else {
      setStaffEmail("");
      setStaffName("");
      setStaffPassword("");
      setUseCustomPerms(false);
      setCustomPerms([]);
      await reloadSettingsUsers();
      setMsg(`Created ${staffRole} user (mandatory 2FA enforced on first login).`);
    }
  };

  const handleUpdateUser = async (
    id: string,
    patch: {
      role?: UserRole;
      customPermissions?: PermissionKey[] | null;
      isActive?: boolean;
      unlock?: boolean;
      revokeSessions?: boolean;
      remove?: boolean;
    }
  ) => {
    setErr(null);
    const res = await adminFetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ updateUser: { id, ...patch } }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setErr(data.error || "User update failed.");
    } else {
      setEditingPermsUser(null);
      await reloadSettingsUsers();
      setMsg("Updated staff user account and applied security policy.");
    }
  };

  const auditExportHref = () => {
    const params = new URLSearchParams();
    params.set("format", "csv");
    if (auditAction) params.set("action", auditAction);
    if (auditOutcome) params.set("outcome", auditOutcome);
    if (auditActor.trim()) params.set("actor", auditActor.trim());
    if (auditFrom) params.set("from", auditFrom);
    if (auditTo) params.set("to", auditTo);
    if (auditQuery.trim()) params.set("q", auditQuery.trim());
    return `/api/admin/audit-logs?${params.toString()}`;
  };

  return (
    <AdminShell
      basePath={basePath}
      role={role}
      userEmail={userEmail}
      title="Settings, Users & Security Audit"
      subtitle="Configure store holidays, announcements, per-page SEO, staff roles, IP allowlist, DPDP retention, and inspect append-only audit logs."
    >
      {err && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {err}
        </div>
      )}
      {msg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{msg}</span>
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Settings sections">
        {[
          { id: "general", label: "Store & Announcements" },
          { id: "seo", label: "Per-Page SEO" },
          { id: "security", label: "Security, Stats & DPDP" },
          { id: "users", label: `User Management (${users.length})` },
          { id: "recycle", label: `Recycle Bin (${initialRecycledItems.length})` },
          { id: "audit", label: `Audit Logs (${auditTotal})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`min-h-[42px] rounded-xl px-4 text-xs font-bold ${
              activeTab === t.id
                ? "bg-[#0f172a] text-white"
                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: STORE HOLIDAYS, ANNOUNCEMENTS, INTEGRATIONS */}
      {activeTab === "general" && (
        <form onSubmit={handleSaveGeneralAndSecurity} className="space-y-6 text-xs">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Megaphone className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
              <span>Announcement Banner &amp; Live Preview</span>
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input
                aria-label="Banner title"
                placeholder="Banner title (e.g. Festive Sale)"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
              />
              <input
                aria-label="Banner message"
                placeholder="Announcement message"
                value={annText}
                onChange={(e) => setAnnText(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 sm:col-span-2 lg:col-span-2"
              />
              <input
                aria-label="Banner CTA label"
                placeholder="CTA label"
                value={annCtaLabel}
                onChange={(e) => setAnnCtaLabel(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
              />
              <input
                aria-label="Banner CTA link"
                placeholder="CTA link (e.g. /contact)"
                value={annCtaHref}
                onChange={(e) => setAnnCtaHref(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
              />
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
                <input
                  type="date"
                  aria-label="Banner start date"
                  value={annStart}
                  onChange={(e) => setAnnStart(e.target.value)}
                  className="min-h-[40px] w-full min-w-0 rounded-xl border border-slate-300 px-2"
                />
                <input
                  type="date"
                  aria-label="Banner end date"
                  value={annEnd}
                  onChange={(e) => setAnnEnd(e.target.value)}
                  className="min-h-[40px] w-full min-w-0 rounded-xl border border-slate-300 px-2"
                />
                <button
                  type="button"
                  onClick={handleAddAnnouncement}
                  aria-label="Add announcement banner"
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-slate-900 px-3.5 font-bold text-white hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {annText.trim() && (
              <div className="mt-3 rounded-xl bg-[#c62828] px-4 py-2 text-center font-semibold text-white">
                Preview: <strong>{annTitle || "Notice"}:</strong> {annText} ({annCtaLabel})
              </div>
            )}

            {announcements.length > 0 && (
              <ul className="mt-4 space-y-2">
                {announcements.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
                  >
                    <span>
                      <strong>{a.title}:</strong> {a.message} ({a.startDate || "Now"} to{" "}
                      {a.endDate || "Ongoing"})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAnnouncements((prev) => prev.filter((x) => x.id !== a.id))
                      }
                      aria-label={`Remove announcement ${a.title}`}
                      className="text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-slate-900">
              Holiday Closures
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-4">
              <input
                type="date"
                aria-label="Holiday date"
                value={holDate}
                onChange={(e) => setHolDate(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-300 px-3"
              />
              <input
                aria-label="Holiday name"
                value={holLabel}
                onChange={(e) => setHolLabel(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-300 px-3"
              />
              <input
                aria-label="Optional holiday note"
                value={holNote}
                onChange={(e) => setHolNote(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-300 px-3"
              />
              <button
                type="button"
                onClick={handleAddHoliday}
                className="min-h-[40px] rounded-xl bg-slate-900 px-4 font-bold text-white"
              >
                Add Holiday Closure
              </button>
            </div>
            {(settings.holidayClosures || []).length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {settings.holidayClosures.map((h, i) => (
                  <li
                    key={`${h.date}-${i}`}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span>
                      <strong>{h.date}:</strong> {h.label} {h.note ? `— ${h.note}` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          holidayClosures: prev.holidayClosures.filter((_, idx) => idx !== i),
                        }))
                      }
                      aria-label={`Remove holiday ${h.label}`}
                      className="text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-slate-900">
              Notifications, Auto-Reply &amp; Server Integrations Status
            </h2>
            <p className="mt-1 text-slate-500">
              API keys and integration secrets are stored strictly in the server secrets manager and never exposed to browsers.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-slate-700" htmlFor="set-recip">
                  Alert &amp; Inquiry Notification Emails (Comma separated)
                </label>
                <input
                  id="set-recip"
                  value={recipientsText}
                  onChange={(e) => setRecipientsText(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700" htmlFor="set-wa-tpl">
                  Default WhatsApp Auto-Reply Template
                </label>
                <input
                  id="set-wa-tpl"
                  value={settings.whatsappAutoReplyTemplate || ""}
                  onChange={(e) =>
                    setSettings({ ...settings, whatsappAutoReplyTemplate: e.target.value })
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ["Turnstile", integrationStatus.turnstileConfigured],
                ["GA4 Analytics", integrationStatus.ga4Configured],
                ["Google Tag Mgr", integrationStatus.gtmConfigured],
                ["Sentry Scrubbed", integrationStatus.sentryConfigured],
                ["Alert Webhook", integrationStatus.alertWebhookConfigured],
                ["Resend Email", integrationStatus.emailAlertsConfigured],
              ].map(([label, ok]) => (
                <div
                  key={String(label)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <p className="font-bold text-slate-700">{label}</p>
                  <p className={ok ? "font-bold text-emerald-700" : "text-slate-500"}>
                    {ok ? "Configured" : "Not configured"}
                  </p>
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#c62828] px-5 text-sm font-bold text-white hover:bg-[#b71c1c]"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save &amp; Publish Settings</span>
            </button>
          </section>
        </form>
      )}

      {/* TAB 2: PER-PAGE SEO */}
      {activeTab === "seo" && (
        <form onSubmit={handleSaveGeneralAndSecurity} className="space-y-4 text-xs">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                  <Globe className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
                  <span>Per-Page SEO Overrides</span>
                </h2>
                <p className="mt-1 text-slate-500">
                  Recommended lengths: SEO Title 50–60 characters, Meta Description 120–155 characters.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  let updatedCount = 0;
                  setPageSeo((prev) =>
                    prev.map((p) => {
                      const needsTitle = !p.seoTitle.trim() || p.seoTitle.trim().length < 30;
                      const needsDesc =
                        !p.metaDescription.trim() || p.metaDescription.trim().length < 120;
                      if (!needsTitle && !needsDesc) return p;
                      updatedCount++;
                      const suggested = suggestPageSeo(p.routePath, p.h1Override);
                      return {
                        ...p,
                        seoTitle: needsTitle ? suggested.seoTitle : p.seoTitle,
                        metaDescription: needsDesc ? suggested.metaDescription : p.metaDescription,
                      };
                    })
                  );
                  setMsg(
                    updatedCount > 0
                      ? `Auto-filled missing SEO for ${updatedCount} page(s). Click "Save SEO Metadata" to publish.`
                      : "All pages already have complete SEO titles and descriptions."
                  );
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
              >
                <Sparkles className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
                <span>Auto-Fill All Missing SEO</span>
              </button>
            </div>
            <div className="mt-4 space-y-5">
              {pageSeo.map((item, idx) => {
                const tLen = item.seoTitle.length;
                const dLen = item.metaDescription.length;
                return (
                  <div
                    key={item.routePath}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-sm font-bold text-slate-900">{item.routePath}</p>
                      <button
                        type="button"
                        onClick={() => {
                          const suggested = suggestPageSeo(item.routePath, item.h1Override);
                          setPageSeo((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? {
                                    ...p,
                                    seoTitle: suggested.seoTitle,
                                    metaDescription: suggested.metaDescription,
                                  }
                                : p
                            )
                          );
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#c62828]" aria-hidden="true" />
                        <span>Suggest SEO</span>
                      </button>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <div className="flex justify-between">
                          <label className="font-bold text-slate-700">SEO Title</label>
                          <span
                            className={`font-bold ${
                              tLen >= 50 && tLen <= 60 ? "text-emerald-700" : "text-amber-700"
                            }`}
                          >
                            {tLen} / 50–60 chars
                          </span>
                        </div>
                        <input
                          value={item.seoTitle}
                          onChange={(e) =>
                            setPageSeo((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, seoTitle: e.target.value } : p
                              )
                            )
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700">H1 Override (Optional)</label>
                        <input
                          value={item.h1Override || ""}
                          onChange={(e) =>
                            setPageSeo((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, h1Override: e.target.value || null } : p
                              )
                            )
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3"
                        />
                      </div>
                    </div>
                    <div className="mt-3">
                      <div className="flex justify-between">
                        <label className="font-bold text-slate-700">Meta Description</label>
                        <span
                          className={`font-bold ${
                            dLen >= 120 && dLen <= 155 ? "text-emerald-700" : "text-amber-700"
                          }`}
                        >
                          {dLen} / 120–155 chars
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={item.metaDescription}
                        onChange={(e) =>
                          setPageSeo((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, metaDescription: e.target.value } : p
                            )
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5"
                      />
                    </div>
                    <div className="mt-3 rounded-lg border border-slate-200 bg-white p-2.5">
                      <p className="truncate text-[11px] text-emerald-700">
                        https://www.shreeenterpriseskop.com{item.routePath === "/" ? "" : item.routePath}
                      </p>
                      <p className="truncate text-xs font-bold text-blue-700">
                        {item.seoTitle || "Click 'Suggest SEO' to auto-generate title"}
                      </p>
                      <p className="line-clamp-2 text-[11px] text-slate-600">
                        {item.metaDescription || "Click 'Suggest SEO' to auto-generate meta description."}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="submit"
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#c62828] px-5 text-sm font-bold text-white hover:bg-[#b71c1c]"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save SEO Metadata</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: SECURITY, VERIFIED STATS & DPDP */}
      {activeTab === "security" && (
        <div className="space-y-6 text-xs">
          <form onSubmit={handleSaveGeneralAndSecurity} className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-display text-base font-bold text-slate-900">
                Verified Trust Bar Statistics
              </h2>
              <p className="mt-1 text-slate-500">
                Unverified numbers stay hidden from visitors until verified by the Owner.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {settings.trustCounters.map((counter, idx) => (
                  <div key={counter.id} className="rounded-xl border border-slate-200 p-3.5">
                    <p className="font-bold text-slate-800">{counter.label}</p>
                    <input
                      type="number"
                      aria-label={`${counter.label} value`}
                      value={counter.value ?? ""}
                      onChange={(e) => {
                        const val = e.target.value === "" ? null : Number(e.target.value);
                        setSettings((prev) => ({
                          ...prev,
                          trustCounters: prev.trustCounters.map((c, i) =>
                            i === idx ? { ...c, value: val } : c
                          ),
                        }));
                      }}
                      className="mt-2 min-h-[38px] w-full rounded-lg border border-slate-300 px-2.5 text-sm"
                    />
                    <label className="mt-2 flex items-center gap-2 font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={counter.isVerified}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            trustCounters: prev.trustCounters.map((c, i) =>
                              i === idx ? { ...c, isVerified: e.target.checked } : c
                            ),
                          }))
                        }
                      />
                      <span>Verified &amp; Public</span>
                    </label>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                <Shield className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
                <span>Admin IP Allowlist &amp; DPDP Act 2023 Retention</span>
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="set-iplist">
                    Admin IP / CIDR Allowlist (Comma separated; blank = all IPs with MFA)
                  </label>
                  <input
                    id="set-iplist"
                    value={allowlistText}
                    onChange={(e) => setAllowlistText(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="set-ret">
                    Inactive Inquiry Auto-Purge Retention (Months)
                  </label>
                  <input
                    id="set-ret"
                    type="number"
                    min={1}
                    max={60}
                    value={settings.leadRetentionMonths}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        leadRetentionMonths: Number(e.target.value) || 24,
                      })
                    }
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3"
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#c62828] px-5 text-sm font-bold text-white"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>Save Security Policy</span>
                </button>
                <button
                  type="button"
                  onClick={handleRotateLeadKeys}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-4 font-bold text-slate-800 hover:bg-slate-50"
                >
                  Re-Encrypt Inquiries (Key Version {settings.keyVersion || 1})
                </button>
              </div>
            </section>
          </form>

          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handlePasswordChange}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                <KeyRound className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
                <span>Rotate Admin Password (Argon2id)</span>
              </h2>
              <input
                type="password"
                required
                aria-label="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                type="password"
                required
                minLength={12}
                aria-label="New 12+ character password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-slate-900 px-5 font-bold text-white"
              >
                Rotate Password &amp; Revoke All Prior Sessions
              </button>
            </form>

            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-display text-base font-bold text-slate-900">
                MFA Recovery Codes
              </h2>
              <p className="text-slate-600">
                Regenerating issues 8 new single-use recovery codes and invalidates older codes.
              </p>
              <button
                type="button"
                onClick={handleRegenerateRecovery}
                className="min-h-[42px] rounded-xl bg-slate-900 px-4 font-bold text-white"
              >
                Regenerate Recovery Codes
              </button>
              {freshRecoveryCodes && (
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 font-mono font-bold">
                  {freshRecoveryCodes.map((c) => (
                    <span key={c} className="rounded bg-white px-2 py-1 text-center border border-slate-200">
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>

          {initialDeletionRequests.length > 0 && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
              <h2 className="font-display text-base font-bold text-amber-950">
                DPDP Act 2023 Data Deletion Requests ({initialDeletionRequests.length})
              </h2>
              <div className="mt-3 space-y-2">
                {initialDeletionRequests.map((dr) => (
                  <div
                    key={dr.id}
                    className="flex flex-wrap justify-between rounded-xl border border-amber-200 bg-white px-4 py-2.5"
                  >
                    <span>
                      Contact: <code className="font-mono">{dr.contactMasked}</code> · Reason:{" "}
                      {dr.reason}
                    </span>
                    <span className="font-bold uppercase text-amber-800">{dr.status}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 4: USER MANAGEMENT */}
      {activeTab === "users" && (
        <div className="space-y-6 text-xs">
          <form
            onSubmit={handleCreateUser}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <UserPlus className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
              <span>Add Staff or Owner Account (Mandatory 2FA Enforced)</span>
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="email"
                required
                aria-label="New user email"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                required
                aria-label="New user full name"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                type="password"
                required
                minLength={12}
                aria-label="Initial strong password (12+ chars)"
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
              />
              <select
                aria-label="User role"
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as UserRole)}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="editor">Editor (Media &amp; Catalog)</option>
                <option value="content_viewer">Content Viewer (Read-only)</option>
                <option value="lead_handler">Lead Handler (Inquiries &amp; Status)</option>
                <option value="owner">Owner (Full Access)</option>
              </select>
            </div>

            {staffRole !== "owner" && (
              <div>
                <label className="flex items-center gap-2 font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={useCustomPerms}
                    onChange={(e) => setUseCustomPerms(e.target.checked)}
                  />
                  <span>Customize granular permissions for this account</span>
                </label>
                {useCustomPerms && (
                  <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4">
                    {ALL_PERMISSIONS.map((perm) => (
                      <label key={perm} className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={customPerms.includes(perm)}
                          onChange={(e) =>
                            setCustomPerms((prev) =>
                              e.target.checked
                                ? [...prev, perm]
                                : prev.filter((p) => p !== perm)
                            )
                          }
                        />
                        <span className="font-mono text-[11px]">{perm}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[#c62828] px-5 font-bold text-white"
            >
              Create Account
            </button>
          </form>

          <div className="space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Users className="h-4 w-4 text-slate-600" aria-hidden="true" />
                      <span className="font-display text-sm font-bold text-slate-900">
                        {u.name}
                      </span>
                      <span className="font-mono text-slate-600">{u.email}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          u.totpEnabled
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {u.totpEnabled ? "2FA Active" : "MFA Setup Pending"}
                      </span>
                      {u.isLocked && (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                          Locked
                        </span>
                      )}
                      {!u.isActive && (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                          Disabled
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-slate-500">
                      Last Login:{" "}
                      <strong>
                        {u.lastLoginAt
                          ? u.lastLoginAt.slice(0, 19).replace("T", " ")
                          : "Never"}
                      </strong>{" "}
                      · Active Sessions: <strong>{u.activeSessions?.length || 0}</strong>
                      {u.customPermissions?.length
                        ? ` · Custom Permissions (${u.customPermissions.length})`
                        : ""}
                    </p>

                    {u.activeSessions && u.activeSessions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {u.activeSessions.map((as) => (
                          <span
                            key={as.id}
                            className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] text-slate-700"
                          >
                            {as.deviceLabel} · {as.ipAddress}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Role for ${u.email}`}
                      value={u.role}
                      onChange={(e) =>
                        handleUpdateUser(u.id, { role: e.target.value as UserRole })
                      }
                      className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 font-bold"
                    >
                      <option value="owner">Owner</option>
                      <option value="editor">Editor</option>
                      <option value="content_viewer">Content Viewer</option>
                      <option value="lead_handler">Lead Handler</option>
                    </select>

                    {u.role !== "owner" && (
                      <button
                        type="button"
                        onClick={() => setEditingPermsUser(u)}
                        className="min-h-[38px] rounded-xl border border-slate-300 px-3 font-semibold hover:bg-slate-50"
                      >
                        Permissions
                      </button>
                    )}

                    {u.isLocked && (
                      <button
                        type="button"
                        onClick={() => handleUpdateUser(u.id, { unlock: true })}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 font-bold text-amber-900"
                      >
                        <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Unlock</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleUpdateUser(u.id, { isActive: !u.isActive })}
                      className="min-h-[38px] rounded-xl border border-slate-300 px-3 font-semibold hover:bg-slate-50"
                    >
                      {u.isActive ? "Disable" : "Enable"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleUpdateUser(u.id, { revokeSessions: true })}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 px-3 font-semibold hover:bg-slate-50"
                    >
                      <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Revoke Sessions</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRemoveUserTarget(u)}
                      aria-label={`Remove ${u.email}`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {editingPermsUser && (
            <div className="rounded-2xl border-2 border-slate-900 bg-white p-5 shadow-lg">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Custom Permissions for {editingPermsUser.email}
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ALL_PERMISSIONS.map((perm) => {
                  const list = editingPermsUser.customPermissions || [];
                  return (
                    <label key={perm} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={list.includes(perm)}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...list, perm]
                            : list.filter((p) => p !== perm);
                          setEditingPermsUser({
                            ...editingPermsUser,
                            customPermissions: next,
                          });
                        }}
                      />
                      <span className="font-mono text-[11px]">{perm}</span>
                    </label>
                  );
                })}
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateUser(editingPermsUser.id, {
                      customPermissions: editingPermsUser.customPermissions || [],
                    })
                  }
                  className="min-h-[38px] rounded-xl bg-[#c62828] px-4 font-bold text-white"
                >
                  Save Custom Permissions
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateUser(editingPermsUser.id, { customPermissions: null })
                  }
                  className="min-h-[38px] rounded-xl border border-slate-300 px-4 font-semibold"
                >
                  Reset to Role Defaults
                </button>
                <button
                  type="button"
                  onClick={() => setEditingPermsUser(null)}
                  className="min-h-[38px] rounded-xl border border-slate-300 px-4 font-semibold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: AUDIT LOGS */}
      {activeTab === "audit" && (
        <div className="space-y-4 text-xs">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 font-display text-base font-bold text-slate-900">
                <Filter className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
                <span>Append-Only Security &amp; Content Audit Log ({auditTotal})</span>
              </div>
              <a
                href={auditExportHref()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 font-bold text-white"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Export Audit CSV</span>
              </a>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <input
                type="search"
                aria-label="Search audit summary"
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-300 px-3"
              />
              <input
                aria-label="Filter by actor email"
                value={auditActor}
                onChange={(e) => setAuditActor(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-300 px-3"
              />
              <select
                aria-label="Filter by audit action"
                value={auditAction}
                onChange={(e) => setAuditAction(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5"
              >
                <option value="">All Actions</option>
                <option value="login">login</option>
                <option value="login_failed">login_failed</option>
                <option value="access_denied">access_denied</option>
                <option value="reveal_pii">reveal_pii</option>
                <option value="export_csv">export_csv</option>
                <option value="role_change">role_change</option>
                <option value="create">create</option>
                <option value="update">update</option>
                <option value="delete">delete</option>
                <option value="upload">upload</option>
              </select>
              <select
                aria-label="Filter by audit outcome"
                value={auditOutcome}
                onChange={(e) => setAuditOutcome(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5"
              >
                <option value="">All Outcomes</option>
                <option value="success">success</option>
                <option value="failure">failure</option>
                <option value="denied">denied</option>
              </select>
              <input
                type="date"
                aria-label="Audit from date"
                value={auditFrom}
                onChange={(e) => setAuditFrom(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-300 px-2"
              />
              <input
                type="date"
                aria-label="Audit to date"
                value={auditTo}
                onChange={(e) => setAuditTo(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-300 px-2"
              />
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Time</th>
                    <th className="py-2 pr-4">Actor</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Outcome</th>
                    <th className="py-2 pr-4">IP</th>
                    <th className="py-2">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap py-2 pr-4 text-slate-500">
                        {log.createdAt.slice(0, 19).replace("T", " ")}
                      </td>
                      <td className="py-2 pr-4 font-semibold text-slate-800">{log.actorEmail}</td>
                      <td className="py-2 pr-4">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-2 pr-4">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            log.outcome === "denied" || log.outcome === "failure"
                              ? "bg-red-100 text-red-700"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {log.outcome || "success"}
                        </span>
                      </td>
                      <td className="py-2 pr-4 font-mono text-slate-500">{log.ipAddress}</td>
                      <td className="py-2 text-slate-700">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              page={auditPage}
              totalPages={auditTotalPages}
              totalItems={auditTotal}
              onPageChange={(nextP) => void fetchAuditLogs(nextP)}
            />
          </div>
        </div>
      )}

      {/* TAB: UNIFIED 30-DAY RECYCLE BIN */}
      {activeTab === "recycle" && (
        <SettingsRecycleBin
          initialItems={initialRecycledItems}
          onMessage={(m) => setMsg(m)}
          onError={(e) => setErr(e || null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(removeUserTarget)}
        title="Remove Admin User?"
        description="This immediately revokes all active sessions for this user and removes their access. The last active Owner cannot be removed."
        itemName={removeUserTarget?.email}
        confirmLabel="Remove User"
        onConfirm={() => {
          if (removeUserTarget) {
            const id = removeUserTarget.id;
            setRemoveUserTarget(null);
            void handleUpdateUser(id, { remove: true });
          }
        }}
        onCancel={() => setRemoveUserTarget(null)}
      />
    </AdminShell>
  );
}
