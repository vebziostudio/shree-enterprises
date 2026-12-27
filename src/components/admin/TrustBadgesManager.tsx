"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { adminFetch } from "@/lib/admin-fetch";
import type { TrustBadgeItem, UserRole } from "@/lib/types";

function getExpiryStatus(validUntil: string | null): {
  expired: boolean;
  expiringSoon: boolean;
  daysRemaining: number | null;
} {
  if (!validUntil) return { expired: false, expiringSoon: false, daysRemaining: null };
  const ms = Date.parse(validUntil);
  if (Number.isNaN(ms)) return { expired: false, expiringSoon: false, daysRemaining: null };
  const days = Math.ceil((ms - Date.now()) / (24 * 60 * 60 * 1000));
  return {
    expired: days < 0,
    expiringSoon: days >= 0 && days <= 30,
    daysRemaining: days,
  };
}

export function TrustBadgesManager({
  basePath,
  role,
  userEmail,
  initialBadges,
  initialArchived = [],
}: {
  basePath: string;
  role: UserRole;
  userEmail: string;
  initialBadges: TrustBadgeItem[];
  initialArchived?: TrustBadgeItem[];
}) {
  const isOwner = role === "owner";
  const canEditDocs = role === "owner" || role === "editor";

  const [badges, setBadges] = useState<TrustBadgeItem[]>(
    [...initialBadges].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [archivedBadges, setArchivedBadges] = useState<TrustBadgeItem[]>(initialArchived);
  const [newLabel, setNewLabel] = useState("");
  const [newIssuer, setNewIssuer] = useState("");
  const [newValidUntil, setNewValidUntil] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<TrustBadgeItem | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSaveBadge = async (badge: TrustBadgeItem, patch?: Partial<TrustBadgeItem>) => {
    if (!canEditDocs) return;
    setErr(null);
    const merged = { ...badge, ...patch };
    const res = await adminFetch("/api/admin/trust-badges", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: merged.id,
        label: merged.label,
        issuer: merged.issuer,
        validUntil: merged.validUntil || null,
        certificateDocumentUrl: merged.certificateDocumentUrl,
        ...(patch && typeof patch.isVerified === "boolean"
          ? { isVerified: patch.isVerified }
          : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setErr(data.error || "Could not update badge.");
      return;
    }
    setBadges((prev) => prev.map((b) => (b.id === badge.id ? data.badge : b)));
    setMsg(`Updated "${data.badge.label}" (Verified: ${data.badge.isVerified ? "Yes" : "No"}).`);
  };

  const handleUploadCert = async (badge: TrustBadgeItem, file: File) => {
    if (!canEditDocs) return;
    setErr(null);
    const fd = new FormData();
    fd.append("file", file);

    const res = await adminFetch("/api/admin/media/upload?allowDocument=true", {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setErr(data.error || "Certificate upload failed.");
      return;
    }
    // Attach private certificate document URL; Owner verifies separately (or stays owner-gated)
    await handleSaveBadge(badge, {
      certificateDocumentUrl: data.desktopUrl,
      ...(isOwner ? { isVerified: true } : {}),
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditDocs || !newLabel.trim()) return;
    setErr(null);
    const res = await adminFetch("/api/admin/trust-badges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: newLabel.trim(),
        issuer: newIssuer.trim(),
        validUntil: newValidUntil || null,
        isVerified: false,
      }),
    });
    const data = await res.json();
    if (res.ok && data.badge) {
      setBadges((prev) => [...prev, data.badge]);
      setNewLabel("");
      setNewIssuer("");
      setNewValidUntil("");
      setMsg(`Added "${data.badge.label}" (hidden until Owner marks Verified).`);
    } else {
      setErr(data.error || "Create failed.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !isOwner) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await adminFetch(`/api/admin/trust-badges?id=${encodeURIComponent(target.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setBadges((prev) => prev.filter((b) => b.id !== target.id));
      setArchivedBadges((prev) => [{ ...target, deletedAt: new Date().toISOString() }, ...prev]);
      setMsg(`Removed trust badge "${target.label}" (30-day undo available).`);
    }
  };

  const handleRestore = async (id: string) => {
    if (!isOwner) return;
    const res = await adminFetch("/api/admin/trust-badges", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, restore: true }),
    });
    const data = await res.json();
    if (res.ok && data.badge) {
      setBadges((prev) => [...prev, data.badge]);
      setArchivedBadges((prev) => prev.filter((b) => b.id !== id));
      setMsg(`Restored badge "${data.badge.label}".`);
    }
  };

  const expiringAlerts = badges.filter((b) => {
    const st = getExpiryStatus(b.validUntil);
    return st.expired || st.expiringSoon;
  });

  return (
    <AdminShell
      basePath={basePath}
      role={role}
      userEmail={userEmail}
      title="Trust Badges & Authorization Documents"
      subtitle="Badges show on the public site only when Verified by the Owner and unexpired. Supporting PDFs stay in private storage and are never public."
    >
      {expiringAlerts.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <p className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <span>Certificate Expiry Notice (30-Day Alert)</span>
          </p>
          <ul className="mt-1 list-disc pl-5">
            {expiringAlerts.map((b) => {
              const st = getExpiryStatus(b.validUntil);
              return (
                <li key={`exp-${b.id}`}>
                  <strong>{b.label}:</strong>{" "}
                  {st.expired
                    ? `Expired on ${b.validUntil} (automatically hidden from public site)`
                    : `Expires in ${st.daysRemaining} day(s) on ${b.validUntil}`}
                </li>
              );
            })}
          </ul>
        </div>
      )}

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

      <div className="space-y-4">
        {badges.map((badge) => {
          const exp = getExpiryStatus(badge.validUntil);
          const isPubliclyVisible = badge.isVerified && !exp.expired;

          return (
            <div
              key={badge.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isPubliclyVisible
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-2">
                    <input
                      aria-label={`Badge label for ${badge.label}`}
                      disabled={!canEditDocs}
                      value={badge.label}
                      onChange={(e) =>
                        setBadges((prev) =>
                          prev.map((b) =>
                            b.id === badge.id ? { ...b, label: e.target.value } : b
                          )
                        )
                      }
                      className="border-b border-transparent font-display text-sm font-bold text-slate-900 focus:border-slate-300 focus:outline-none disabled:bg-transparent"
                    />
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span>
                        Public Status:{" "}
                        <strong
                          className={
                            isPubliclyVisible
                              ? "text-emerald-700"
                              : exp.expired
                                ? "text-red-700"
                                : "text-amber-700"
                          }
                        >
                          {isPubliclyVisible
                            ? "Verified & Live"
                            : exp.expired
                              ? "Expired (Hidden)"
                              : "Hidden Until Verified"}
                        </strong>
                      </span>

                      <label className="flex items-center gap-1.5">
                        <span className="font-semibold">Expires:</span>
                        <input
                          type="date"
                          disabled={!canEditDocs}
                          value={badge.validUntil || ""}
                          onChange={(e) =>
                            setBadges((prev) =>
                              prev.map((b) =>
                                b.id === badge.id
                                  ? { ...b, validUntil: e.target.value || null }
                                  : b
                              )
                            )
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        />
                      </label>

                      {badge.certificateDocumentUrl && (
                        <a
                          href={badge.certificateDocumentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#c62828] underline"
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>View Private Certificate (Admin Only)</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {canEditDocs && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Attach PDF/Image</span>
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadCert(badge, file);
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => handleSaveBadge(badge)}
                      className="min-h-[38px] rounded-xl border border-slate-300 px-3 font-semibold hover:bg-slate-50"
                    >
                      Save Details
                    </button>

                    {isOwner ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveBadge(badge, { isVerified: !badge.isVerified })
                          }
                          className={`min-h-[38px] rounded-xl px-3.5 font-bold ${
                            badge.isVerified
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-900 text-white"
                          }`}
                        >
                          {badge.isVerified ? "Verified — Click to Hide" : "Mark Verified"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(badge)}
                          aria-label={`Delete ${badge.label}`}
                          className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600">
                        Owner verification required
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {canEditDocs && (
        <form
          onSubmit={handleCreate}
          className="mt-8 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-sm"
        >
          <div className="min-w-[200px] flex-1">
            <label className="block font-bold text-slate-700" htmlFor="nb-label">
              Add New Credential Badge
            </label>
            <input
              id="nb-label"
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
            <span className="mt-0.5 block text-[11px] text-slate-500">
              e.g., Dell Registered Partner
            </span>
          </div>
          <div className="min-w-[180px] flex-1">
            <label className="block font-bold text-slate-700" htmlFor="nb-issuer">
              Issuing Organization
            </label>
            <input
              id="nb-issuer"
              value={newIssuer}
              onChange={(e) => setNewIssuer(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
            <span className="mt-0.5 block text-[11px] text-slate-500">
              e.g., Dell Technologies India
            </span>
          </div>
          <div>
            <label className="block font-bold text-slate-700" htmlFor="nb-exp">
              Expiry Date
            </label>
            <input
              id="nb-exp"
              type="date"
              value={newValidUntil}
              onChange={(e) => setNewValidUntil(e.target.value)}
              className="mt-1 min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
            />
            <span className="mt-0.5 block text-[11px] text-slate-500">Optional renewal date</span>
          </div>
          <button
            type="submit"
            className="min-h-[42px] rounded-xl bg-[#c62828] px-5 font-bold text-white hover:bg-[#b71c1c]"
          >
            Add Badge
          </button>
        </form>
      )}

      {isOwner && archivedBadges.length > 0 && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs">
          <h2 className="font-display text-sm font-bold text-slate-800">
            Recently Removed Badges (30-Day Undo)
          </h2>
          <div className="mt-3 space-y-2">
            {archivedBadges.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5"
              >
                <span>{b.label}</span>
                <button
                  type="button"
                  onClick={() => handleRestore(b.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Trust Badge?"
        description="Removing this badge hides it from the storefront immediately. You can restore it within 30 days."
        itemName={deleteTarget?.label}
        confirmLabel="Remove Badge"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
