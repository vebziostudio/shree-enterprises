"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { CheckCircle2, CreditCard, Monitor, Save, Smartphone } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useUnsavedAutosave } from "@/components/admin/ui/useUnsavedAutosave";
import { adminFetch } from "@/lib/admin-fetch";
import { isValidIndianPhone } from "@/lib/validators";
import type { HolidayClosure, OpeningHourRow, ShopCardConfig, UserRole } from "@/lib/types";

const DEFAULT_HOURS: OpeningHourRow[] = [
  { day: "Monday", open: "10:00", close: "20:30", closed: false },
  { day: "Tuesday", open: "10:00", close: "20:30", closed: false },
  { day: "Wednesday", open: "10:00", close: "20:30", closed: false },
  { day: "Thursday", open: "10:00", close: "20:30", closed: false },
  { day: "Friday", open: "10:00", close: "20:30", closed: false },
  { day: "Saturday", open: "10:00", close: "20:30", closed: false },
  { day: "Sunday", open: "10:00", close: "14:00", closed: true },
];

export function ShopCardManager({
  basePath,
  role,
  userEmail,
  initialCard,
  qrDataUrl,
  holidayClosures = [],
}: {
  basePath: string;
  role: UserRole;
  userEmail: string;
  initialCard: ShopCardConfig;
  qrDataUrl: string;
  holidayClosures?: HolidayClosure[];
}) {
  const canEdit = role === "owner" || role === "editor";
  const [card, setCard] = useState<ShopCardConfig>(initialCard);
  const [liveQrUrl, setLiveQrUrl] = useState<string>(qrDataUrl);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const updateCard = (next: ShopCardConfig) => {
    setCard(next);
    setIsDirty(true);
  };

  const { savedLabel, hasDraftToRestore, restoreDraft, clearDraft } = useUnsavedAutosave({
    storageKey: "shree_draft_shop_card",
    data: card,
    isDirty,
    onRestore: (restored) => {
      setCard(restored);
      setIsDirty(true);
    },
  });

  // Regenerate live QR code from vCard or website URL whenever card details change
  useEffect(() => {
    let active = true;
    const payload =
      card.qrDefaultMode === "whatsapp"
        ? `https://wa.me/${card.whatsappDigits.replace(/[^\d]/g, "")}`
        : card.qrDefaultMode === "website"
          ? card.websiteUrl
          : [
              "BEGIN:VCARD",
              "VERSION:3.0",
              `FN:${card.ownerName} - ${card.businessName}`,
              `ORG:${card.businessName}`,
              `TITLE:${card.ownerTitle}`,
              `TEL;TYPE=WORK:${card.phoneE164}`,
              `TEL;TYPE=CELL:+${card.whatsappDigits.replace(/[^\d]/g, "")}`,
              `EMAIL:${card.email}`,
              `ADR:;;${card.streetAddress};${card.city};${card.state};${card.postalCode};IN`,
              `URL:${card.websiteUrl}`,
              "END:VCARD",
            ].join("\n");

    QRCode.toDataURL(payload, { width: 160, margin: 1 })
      .then((url) => {
        if (active) setLiveQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [card]);

  const validateBeforeSave = (): boolean => {
    const errors: Record<string, string> = {};
    if (!isValidIndianPhone(card.phoneDisplay) || !isValidIndianPhone(card.phoneE164)) {
      errors.phone = "Enter a valid 10-digit Indian mobile number starting with 6–9.";
    }
    if (!isValidIndianPhone(card.whatsappDisplay) || !isValidIndianPhone(card.whatsappDigits)) {
      errors.whatsapp = "Enter a valid 10-digit WhatsApp mobile number starting with 6–9.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(card.email.trim())) {
      errors.email = "Enter a valid business email address.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!validateBeforeSave()) {
      setErr("Fix the highlighted validation errors before publishing.");
      return;
    }

    setSaving(true);
    setMsg(null);
    setErr(null);

    const payload = {
      businessName: card.businessName,
      ownerName: card.ownerName,
      ownerTitle: card.ownerTitle,
      tagline: card.tagline,
      shortBio: card.shortBio,
      phoneDisplay: card.phoneDisplay,
      phoneE164: card.phoneE164,
      whatsappDisplay: card.whatsappDisplay,
      whatsappDigits: card.whatsappDigits,
      email: card.email,
      websiteUrl: card.websiteUrl,
      streetAddress: card.streetAddress,
      locality: card.locality,
      city: card.city,
      state: card.state,
      postalCode: card.postalCode,
      country: card.country,
      googleMapsUrl: card.googleMapsUrl,
      googleMapsEmbedUrl: card.googleMapsEmbedUrl,
      geoLat: Number(card.geoLat),
      geoLng: Number(card.geoLng),
      openingHours: card.openingHours,
      openingHoursNote: card.openingHoursNote,
      themePrimaryColor: card.themePrimaryColor,
      themeAccentColor: card.themeAccentColor,
      themeSurfaceColor: card.themeSurfaceColor,
      qrDefaultMode: card.qrDefaultMode,
    };

    try {
      const res = await adminFetch("/api/admin/shop-card", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErr(data.error || "Could not update shop card.");
      } else {
        setCard(data.shopCard);
        setIsDirty(false);
        clearDraft();
        setMsg("Saved Official Digital Business Card & revalidated public site.");
      }
    } catch {
      setErr("Network error while saving Shop Card.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      basePath={basePath}
      role={role}
      userEmail={userEmail}
      title="Official Digital Business Card & NAP"
      subtitle="Keep Name, Address, Phone, WhatsApp, QR Code, and Store Opening Hours synced across Hero, Footer, vCard, and JSON-LD Schema."
    >
      {hasDraftToRestore && canEdit && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>Restore your unsaved Shop Card draft?</span>
          <div className="flex gap-2">
            <button type="button" onClick={restoreDraft} className="rounded-lg bg-amber-800 px-3 py-1 font-bold text-white">
              Restore
            </button>
            <button type="button" onClick={clearDraft} className="rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold">
              Discard
            </button>
          </div>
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

      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-sm lg:col-span-7"
        >
          <div className="flex items-center justify-between">
            <p className="text-slate-500">
              All phone numbers must be 10-digit Indian mobiles (6–9).
            </p>
            {savedLabel && <span className="font-semibold text-emerald-700">{savedLabel}</span>}
          </div>

          <fieldset disabled={!canEdit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-slate-700" htmlFor="sc-bname">
                  Business Name
                </label>
                <input
                  id="sc-bname"
                  required
                  value={card.businessName}
                  onChange={(e) => updateCard({ ...card, businessName: e.target.value })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700" htmlFor="sc-owner">
                  Owner Name &amp; Title
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="sc-owner"
                    required
                    value={card.ownerName}
                    onChange={(e) => updateCard({ ...card, ownerName: e.target.value })}
                    className="min-h-[42px] w-1/2 rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  <input
                    aria-label="Owner title"
                    value={card.ownerTitle}
                    onChange={(e) => updateCard({ ...card, ownerTitle: e.target.value })}
                    className="min-h-[42px] w-1/2 rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-slate-700" htmlFor="sc-phone">
                  Phone Display &amp; E.164
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="sc-phone"
                    required
                    value={card.phoneDisplay}
                    onChange={(e) => updateCard({ ...card, phoneDisplay: e.target.value })}
                    className="min-h-[42px] w-1/2 rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  <input
                    aria-label="Phone E.164"
                    value={card.phoneE164}
                    onChange={(e) => updateCard({ ...card, phoneE164: e.target.value })}
                    className="min-h-[42px] w-1/2 rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
                {fieldErrors.phone && (
                  <p className="mt-1 font-semibold text-red-600">{fieldErrors.phone}</p>
                )}
              </div>
              <div>
                <label className="block font-bold text-slate-700" htmlFor="sc-wa">
                  WhatsApp Display &amp; Digits
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="sc-wa"
                    required
                    value={card.whatsappDisplay}
                    onChange={(e) => updateCard({ ...card, whatsappDisplay: e.target.value })}
                    className="min-h-[42px] w-1/2 rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  <input
                    aria-label="WhatsApp digits"
                    value={card.whatsappDigits}
                    onChange={(e) => updateCard({ ...card, whatsappDigits: e.target.value })}
                    className="min-h-[42px] w-1/2 rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
                {fieldErrors.whatsapp && (
                  <p className="mt-1 font-semibold text-red-600">{fieldErrors.whatsapp}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-slate-700" htmlFor="sc-email">
                  Official Email
                </label>
                <input
                  id="sc-email"
                  type="email"
                  required
                  value={card.email}
                  onChange={(e) => updateCard({ ...card, email: e.target.value })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
                {fieldErrors.email && (
                  <p className="mt-1 font-semibold text-red-600">{fieldErrors.email}</p>
                )}
              </div>
              <div>
                <label className="block font-bold text-slate-700" htmlFor="sc-web">
                  Website URL (HTTPS)
                </label>
                <input
                  id="sc-web"
                  type="url"
                  value={card.websiteUrl}
                  onChange={(e) => updateCard({ ...card, websiteUrl: e.target.value })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700" htmlFor="sc-addr">
                Street Address &amp; Google Maps Link
              </label>
              <input
                id="sc-addr"
                required
                value={card.streetAddress}
                onChange={(e) => updateCard({ ...card, streetAddress: e.target.value })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                aria-label="Google Maps URL"
                type="url"
                value={card.googleMapsUrl}
                onChange={(e) => updateCard({ ...card, googleMapsUrl: e.target.value })}
                className="mt-2 min-h-[40px] w-full rounded-xl border border-slate-300 px-3 text-xs text-slate-600"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800">Verified Store Opening Hours</span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      updateCard({
                        ...card,
                        openingHours: card.openingHours ? null : DEFAULT_HOURS,
                      })
                    }
                    className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    {card.openingHours ? "Hide Hours (Unconfirmed)" : "Enable & Edit Store Hours"}
                  </button>
                )}
              </div>

              {Array.isArray(card.openingHours) && (
                <div className="mt-3 space-y-2">
                  {card.openingHours.map((row, idx) => (
                    <div key={row.day} className="grid grid-cols-4 items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-700">{row.day}</span>
                      <input
                        aria-label={`${row.day} opening time`}
                        type="time"
                        disabled={row.closed}
                        value={row.open}
                        onChange={(e) =>
                          updateCard({
                            ...card,
                            openingHours: card.openingHours!.map((r, i) =>
                              i === idx ? { ...r, open: e.target.value } : r
                            ),
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 disabled:opacity-40"
                      />
                      <input
                        aria-label={`${row.day} closing time`}
                        type="time"
                        disabled={row.closed}
                        value={row.close}
                        onChange={(e) =>
                          updateCard({
                            ...card,
                            openingHours: card.openingHours!.map((r, i) =>
                              i === idx ? { ...r, close: e.target.value } : r
                            ),
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 disabled:opacity-40"
                      />
                      <label className="flex items-center gap-1.5 font-semibold text-slate-600">
                        <input
                          type="checkbox"
                          checked={row.closed}
                          onChange={(e) =>
                            updateCard({
                              ...card,
                              openingHours: card.openingHours!.map((r, i) =>
                                i === idx ? { ...r, closed: e.target.checked } : r
                              ),
                            })
                          }
                        />
                        <span>Closed</span>
                      </label>
                    </div>
                  ))}
                </div>
              )}

              {holidayClosures.length > 0 && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                  <strong>Scheduled Holiday Closures:</strong>{" "}
                  {holidayClosures.map((h) => `${h.date} (${h.label})`).join(" · ")}
                </div>
              )}

              <div className="mt-3">
                <label className="block font-bold text-slate-700" htmlFor="sc-note">
                  Fallback Note When Hours Unconfirmed
                </label>
                <input
                  id="sc-note"
                  value={card.openingHoursNote}
                  onChange={(e) => updateCard({ ...card, openingHoursNote: e.target.value })}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700" htmlFor="sc-bio">
                Card Short Bio
              </label>
              <textarea
                id="sc-bio"
                rows={2}
                value={card.shortBio}
                onChange={(e) => updateCard({ ...card, shortBio: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 font-bold text-slate-700">
                <span>Primary Color:</span>
                <input
                  type="color"
                  value={card.themePrimaryColor}
                  onChange={(e) => updateCard({ ...card, themePrimaryColor: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-2 font-bold text-slate-700">
                <span>Accent Color:</span>
                <input
                  type="color"
                  value={card.themeAccentColor}
                  onChange={(e) => updateCard({ ...card, themeAccentColor: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-2 font-bold text-slate-700">
                <span>QR Target:</span>
                <select
                  value={card.qrDefaultMode}
                  onChange={(e) =>
                    updateCard({
                      ...card,
                      qrDefaultMode: e.target.value as "vcard" | "whatsapp" | "website",
                    })
                  }
                  className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5"
                >
                  <option value="vcard">Contact vCard</option>
                  <option value="website">Store Website URL</option>
                  <option value="whatsapp">WhatsApp Direct</option>
                </select>
              </label>
            </div>
          </fieldset>

          {canEdit && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#c62828] px-6 text-sm font-bold text-white hover:bg-[#b71c1c] disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? "Publishing..." : "Save & Publish Shop Card"}</span>
            </button>
          )}
        </form>

        <aside className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <CreditCard className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
              <span>Live Card Preview &amp; Auto QR</span>
            </h2>
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setPreviewDevice("desktop")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                  previewDevice === "desktop" ? "bg-white text-slate-900 shadow" : "text-slate-700"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice("mobile")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                  previewDevice === "mobile" ? "bg-white text-slate-900 shadow" : "text-slate-700"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mobile</span>
              </button>
            </div>
          </div>

          <div className="mt-4 flex justify-center rounded-2xl bg-slate-100 p-4">
            <div
              className={`w-full rounded-2xl p-5 text-white shadow-lg transition-all ${
                previewDevice === "mobile" ? "max-w-[300px]" : "max-w-md"
              }`}
              style={{ backgroundColor: card.themePrimaryColor }}
            >
              <div
                className="mb-3 h-1 rounded-full"
                style={{ backgroundColor: card.themeAccentColor }}
              />
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Official Digital Business Card
              </p>
              <p className="mt-1 font-display text-lg font-extrabold">{card.businessName}</p>
              <p className="text-xs text-slate-300">
                {card.ownerName} · {card.ownerTitle}
              </p>
              <div className="mt-4 space-y-1 text-xs text-slate-200">
                <p>Call: {card.phoneDisplay}</p>
                <p>WhatsApp: {card.whatsappDisplay}</p>
                <p>Email: {card.email}</p>
                <p>
                  {card.streetAddress}, {card.city} {card.postalCode}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-xl bg-white p-3 text-slate-900">
                <img
                  src={liveQrUrl}
                  alt="Auto-generated Shop Card QR Code"
                  width={80}
                  height={80}
                  className="h-20 w-20 shrink-0"
                />
                <div className="text-[11px]">
                  <p className="font-bold">Scan ({card.qrDefaultMode.toUpperCase()})</p>
                  <p className="text-slate-500">
                    {Array.isArray(card.openingHours)
                      ? `${card.openingHours.filter((d) => !d.closed).length} open days configured`
                      : card.openingHoursNote}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </AdminShell>
  );
}
