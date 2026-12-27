"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Film,
  GripVertical,
  Image as ImageIcon,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { useUnsavedAutosave } from "@/components/admin/ui/useUnsavedAutosave";
import { adminFetch } from "@/lib/admin-fetch";
import { HERO_MOBILE_VIDEO_WARNING_BYTES } from "@/lib/constants";
import type { HeroMediaItem, HeroTransitionStyle, UserRole } from "@/lib/types";

const PRESET_SEASONS = [
  "Default",
  "Monsoon",
  "Diwali",
  "Back-to-School",
  "Exam Season",
  "New Year",
  "Summer Sale",
];

const PAINT_COLOR_PRESETS = [
  { label: "Navy", hex: "#0b1220" },
  { label: "Black", hex: "#000000" },
  { label: "Slate", hex: "#1e293b" },
  { label: "Deep Red", hex: "#7f1d1d" },
  { label: "Emerald", hex: "#064e3b" },
  { label: "Amber", hex: "#78350f" },
  { label: "Royal Blue", hex: "#1e3a8a" },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#0b1220";
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function datesOverlap(a: HeroMediaItem, b: HeroMediaItem): boolean {
  if (a.id === b.id || !a.isActive || !b.isActive) return false;
  if (a.seasonTag === "Default" || b.seasonTag === "Default") return false;
  const aStart = a.startDate ? Date.parse(a.startDate) : -Infinity;
  const aEnd = a.endDate ? Date.parse(a.endDate) : Infinity;
  const bStart = b.startDate ? Date.parse(b.startDate) : -Infinity;
  const bEnd = b.endDate ? Date.parse(b.endDate) : Infinity;
  if (Number.isNaN(aStart) || Number.isNaN(aEnd) || Number.isNaN(bStart) || Number.isNaN(bEnd)) {
    return false;
  }
  return aStart <= bEnd && bStart <= aEnd && a.seasonTag !== b.seasonTag;
}

export function HeroMediaManager({
  basePath,
  role,
  userEmail,
  initialItems,
  initialArchived = [],
}: {
  basePath: string;
  role: UserRole;
  userEmail: string;
  initialItems: HeroMediaItem[];
  initialArchived?: HeroMediaItem[];
}) {
  const canEdit = role === "owner" || role === "editor";
  const [items, setItems] = useState<HeroMediaItem[]>(
    [...initialItems].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [archivedItems, setArchivedItems] = useState<HeroMediaItem[]>(initialArchived);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [previewItem, setPreviewItem] = useState<HeroMediaItem | null>(initialItems[0] || null);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HeroMediaItem | null>(null);
  const [editingItem, setEditingItem] = useState<HeroMediaItem | null>(null);

  // Create form state
  const [title, setTitle] = useState("");
  const [altText, setAltText] = useState("");
  const [accessibilityCaption, setAccessibilityCaption] = useState("");
  const [seasonChoice, setSeasonChoice] = useState("Default");
  const [customSeason, setCustomSeason] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [displayDurationMs, setDisplayDurationMs] = useState(6500);
  const [videoMuted, setVideoMuted] = useState(true);
  const [videoLoop, setVideoLoop] = useState(true);
  const [transitionStyle, setTransitionStyle] = useState<HeroTransitionStyle>("ken_burns");
  const [overlayColor, setOverlayColor] = useState("#0b1220");
  const [overlayOpacity, setOverlayOpacity] = useState(25);
  const [status, setStatus] = useState<"published" | "draft">("published");
  const [desktopFile, setDesktopFile] = useState<File | null>(null);
  const [mobileFile, setMobileFile] = useState<File | null>(null);
  const [uploadedUrls, setUploadedUrls] = useState<{
    mediaType: "image" | "video";
    desktopUrl: string;
    mobileUrl: string | null;
    posterUrl: string | null;
    variants: Record<string, string>;
    mimeType: string;
    fileSizeBytes: number;
    width?: number;
    height?: number;
  } | null>(null);

  const effectiveSeason =
    seasonChoice === "__custom__" ? customSeason.trim() || "Custom" : seasonChoice;

  const isDirty = Boolean(title || altText || desktopFile || uploadedUrls || editingItem);
  const { savedLabel, hasDraftToRestore, restoreDraft, clearDraft } = useUnsavedAutosave({
    storageKey: "shree_draft_hero_media",
    data: { title, altText, accessibilityCaption, seasonChoice, customSeason, startDate, endDate, displayDurationMs, transitionStyle },
    isDirty,
    onRestore: (d) => {
      setTitle(d.title || "");
      setAltText(d.altText || "");
      setAccessibilityCaption(d.accessibilityCaption || "");
      setSeasonChoice(d.seasonChoice || "Default");
      setCustomSeason(d.customSeason || "");
      setStartDate(d.startDate || "");
      setEndDate(d.endDate || "");
      setDisplayDurationMs(d.displayDurationMs || 6500);
      setTransitionStyle(d.transitionStyle || "ken_burns");
    },
  });

  const validationWarnings = useMemo(() => {
    const warnings: string[] = [];
    const missingAlt = items.filter((i) => !i.altText.trim());
    if (missingAlt.length > 0) {
      warnings.push(`${missingAlt.length} hero item(s) are missing required alt text.`);
    }
    const largeVideos = items.filter(
      (i) => i.mediaType === "video" && i.fileSizeBytes > HERO_MOBILE_VIDEO_WARNING_BYTES
    );
    if (largeVideos.length > 0) {
      warnings.push(
        `${largeVideos.length} video item(s) exceed 8 MB (mobile uses poster image fallback automatically).`
      );
    }
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        if (datesOverlap(items[i], items[j])) {
          warnings.push(
            `Schedule overlap detected between "${items[i].seasonTag}" (${items[i].title}) and "${items[j].seasonTag}" (${items[j].title}).`
          );
        }
      }
    }
    return warnings;
  }, [items]);

  const handleUpload = async () => {
    if (!canEdit || !desktopFile) {
      setError("Choose a desktop image or video file first.");
      return;
    }
    setError(null);
    setFeedback(null);
    setUploading(true);

    try {
      const fd = new FormData();
      fd.append("file", desktopFile);
      if (mobileFile) fd.append("mobileFile", mobileFile);

      const res = await adminFetch("/api/admin/media/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Upload failed.");
        setUploading(false);
        return;
      }

      setUploadedUrls(data);
      const draftPreview: HeroMediaItem = {
        id: "preview-new",
        title: title || desktopFile.name,
        mediaType: data.mediaType,
        desktopUrl: data.desktopUrl,
        mobileUrl: data.mobileUrl,
        posterUrl: data.posterUrl,
        variants: data.variants || {},
        mimeType: data.mimeType,
        fileSizeBytes: data.fileSizeBytes,
        width: data.width,
        height: data.height,
        altText: altText || title || desktopFile.name,
        accessibilityCaption: accessibilityCaption || altText || title || desktopFile.name,
        seasonTag: effectiveSeason,
        startDate: startDate || null,
        endDate: endDate || null,
        displayDurationMs,
        videoMuted,
        videoLoop,
        transitionStyle,
        focalPointDesktop: "center center",
        focalPointMobile: "center center",
        overlayColor,
        overlayOpacity,
        sortOrder: items.length + 1,
        isActive: true,
        status,
        updatedAt: new Date().toISOString(),
      };
      setPreviewItem(draftPreview);
      setFeedback("Media sanitized and re-encoded cleanly. Preview ready on the right.");
    } catch {
      setError("Network error uploading file.");
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!uploadedUrls) {
      setError("Upload media first to generate verified private URLs and poster frames.");
      return;
    }
    if (!altText.trim()) {
      setError("Accessible alt text is required.");
      return;
    }
    setSaving(true);
    setError(null);

    try {
      const res = await adminFetch("/api/admin/hero-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          mediaType: uploadedUrls.mediaType,
          desktopUrl: uploadedUrls.desktopUrl,
          mobileUrl: uploadedUrls.mobileUrl,
          posterUrl: uploadedUrls.posterUrl || uploadedUrls.desktopUrl,
          variants: uploadedUrls.variants || {},
          mimeType: uploadedUrls.mimeType,
          fileSizeBytes: uploadedUrls.fileSizeBytes,
          width: uploadedUrls.width,
          height: uploadedUrls.height,
          altText: altText.trim(),
          accessibilityCaption: accessibilityCaption.trim() || altText.trim(),
          seasonTag: effectiveSeason,
          startDate: startDate || null,
          endDate: endDate || null,
          displayDurationMs: Number(displayDurationMs) || 6500,
          videoMuted,
          videoLoop,
          transitionStyle,
          overlayColor,
          overlayOpacity,
          status,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not save hero item.");
      } else {
        setItems((prev) => [...prev, data.item]);
        setPreviewItem(data.item);
        setTitle("");
        setAltText("");
        setAccessibilityCaption("");
        setDesktopFile(null);
        setMobileFile(null);
        setUploadedUrls(null);
        clearDraft();
        setFeedback(
          `Saved hero media "${data.item.title}" (${data.item.status}).${
            data.cacheRefreshed ? " Homepage cache refreshed." : ""
          }`
        );
      }
    } catch {
      setError("Network error saving hero item.");
    } finally {
      setSaving(false);
    }
  };

  const handlePatch = async (
    item: HeroMediaItem,
    patch: Partial<HeroMediaItem>
  ) => {
    if (!canEdit) return;
    setError(null);
    const res = await adminFetch("/api/admin/hero-media", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        item: {
          id: item.id,
          title: patch.title,
          altText: patch.altText,
          accessibilityCaption: patch.accessibilityCaption,
          seasonTag: patch.seasonTag,
          startDate: patch.startDate,
          endDate: patch.endDate,
          displayDurationMs: patch.displayDurationMs,
          videoMuted: patch.videoMuted,
          videoLoop: patch.videoLoop,
          transitionStyle: patch.transitionStyle,
          overlayColor: patch.overlayColor,
          overlayOpacity: patch.overlayOpacity,
          isActive: patch.isActive,
          status: patch.status,
        },
      }),
    });
    const data = await res.json();
    if (res.ok && data.items) {
      setItems(data.items);
      if (data.archivedItems) setArchivedItems(data.archivedItems);
      setEditingItem(null);
      setFeedback(
        `Updated "${item.title}".${data.cacheRefreshed ? " Homepage cache refreshed." : ""}`
      );
    } else {
      setError(data.error || "Update failed.");
    }
  };

  const applyReorder = async (nextOrder: HeroMediaItem[]) => {
    setItems(nextOrder);
    const res = await adminFetch("/api/admin/hero-media", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reorderIds: nextOrder.map((i) => i.id) }),
    });
    if (res.ok) {
      setFeedback("Updated display order and refreshed homepage cache.");
    }
  };

  const handleReorder = async (index: number, dir: -1 | 1) => {
    if (!canEdit) return;
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    await applyReorder(copy);
  };

  const handleDropReorder = async (targetIdx: number) => {
    if (!canEdit || dragIndex === null || dragIndex === targetIdx) {
      setDragIndex(null);
      return;
    }
    const copy = [...items];
    const [moved] = copy.splice(dragIndex, 1);
    copy.splice(targetIdx, 0, moved);
    setDragIndex(null);
    await applyReorder(copy);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !canEdit) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await adminFetch(`/api/admin/hero-media?id=${encodeURIComponent(target.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== target.id));
      setArchivedItems((prev) => [{ ...target, deletedAt: new Date().toISOString() }, ...prev]);
      setFeedback(`Moved "${target.title}" to 30-day Trash (you can restore it below).`);
    }
  };

  const handleRestore = async (id: string) => {
    if (!canEdit) return;
    const res = await adminFetch("/api/admin/hero-media", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restoreId: id }),
    });
    const data = await res.json();
    if (res.ok && data.items) {
      setItems(data.items);
      setArchivedItems(data.archivedItems || []);
      setFeedback("Restored hero media item cleanly.");
    }
  };

  return (
    <AdminShell
      basePath={basePath}
      role={role}
      userEmail={userEmail}
      title="Hero Background Media & Seasons"
      subtitle="Upload re-encoded WebP/AVIF images & MP4 videos, schedule seasonal campaigns, reorder by drag and drop, and preview before publishing."
    >
      {hasDraftToRestore && canEdit && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>An unsaved hero draft was found in this browser session.</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={restoreDraft}
              className="min-h-[32px] rounded-lg bg-amber-800 px-3 py-1.5 font-bold text-white"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={clearDraft}
              className="min-h-[32px] rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {validationWarnings.length > 0 && (
        <div className="mb-4 space-y-1 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <p className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <span>Schedule &amp; Accessibility Warnings</span>
          </p>
          <ul className="list-disc pl-5">
            {validationWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid gap-8 xl:grid-cols-12">
        {canEdit && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                <Plus className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
                <span>Add Scheduled Hero Asset</span>
              </h2>
              {savedLabel && (
                <span className="text-[11px] font-semibold text-emerald-700">{savedLabel}</span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Recommended size: Desktop 1920x1080px (images max 5 MB; videos max 25 MB). Mobile crop 900x1100px.
            </p>

            <form onSubmit={handleCreate} className="mt-4 space-y-4 text-xs">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="hm-title">
                    Slide / Campaign Title
                  </label>
                  <input
                    id="hm-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  <span className="mt-0.5 block text-[11px] text-slate-500">
                    e.g., Diwali Showroom Banner
                  </span>
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="hm-season">
                    Season Tag
                  </label>
                  <select
                    id="hm-season"
                    value={seasonChoice}
                    onChange={(e) => setSeasonChoice(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    {PRESET_SEASONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    <option value="__custom__">Custom Season Tag...</option>
                  </select>
                  {seasonChoice === "__custom__" && (
                    <input
                      aria-label="Custom season tag name"
                      required
                      value={customSeason}
                      onChange={(e) => setCustomSeason(e.target.value)}
                      className="mt-2 min-h-[38px] w-full rounded-xl border border-slate-300 px-3 text-xs"
                    />
                  )}
                </div>
              </div>

              <div className="grid gap-4">
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="hm-file">
                    Desktop Image or Video (JPG/PNG/WebP/AVIF/MP4/WebM)
                  </label>
                  <input
                    id="hm-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
                    onChange={(e) => setDesktopFile(e.target.files?.[0] || null)}
                    className="mt-1 block w-full rounded-xl border border-slate-300 p-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="hm-mobile-file">
                    Optional Mobile Portrait Crop (JPG/PNG/WebP/AVIF)
                  </label>
                  <input
                    id="hm-mobile-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(e) => setMobileFile(e.target.files?.[0] || null)}
                    className="mt-1 block w-full rounded-xl border border-slate-300 p-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-800 hover:file:bg-slate-200"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleUpload}
                disabled={uploading || !desktopFile}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-900 bg-slate-900 px-4 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{uploading ? "Sanitizing & Encoding..." : "1. Upload & Generate Preview"}</span>
              </button>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="hm-start">
                    Start Date (Optional)
                  </label>
                  <input
                    id="hm-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="hm-end">
                    End Date (Optional)
                  </label>
                  <input
                    id="hm-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="hm-dur">
                    Image Duration (ms)
                  </label>
                  <input
                    id="hm-dur"
                    type="number"
                    min={3000}
                    max={30000}
                    value={displayDurationMs}
                    onChange={(e) => setDisplayDurationMs(Number(e.target.value))}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="hm-trans">
                    Transition
                  </label>
                  <select
                    id="hm-trans"
                    value={transitionStyle}
                    onChange={(e) => setTransitionStyle(e.target.value as HeroTransitionStyle)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3"
                  >
                    <option value="ken_burns">Ken Burns Zoom</option>
                    <option value="fade">Smooth Fade</option>
                    <option value="slide">Horizontal Slide</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700" htmlFor="hm-status">
                    Publish State
                  </label>
                  <select
                    id="hm-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "published" | "draft")}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3"
                  >
                    <option value="published">Published (Show Live on Website)</option>
                    <option value="draft">Draft (Hidden / Preview Only)</option>
                  </select>
                </div>
              </div>

              {/* Background Paint Colour & Tint Opacity */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">
                    Background Paint Colour &amp; Clarity
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Tint: {overlayOpacity}% (lower = clearer video/image)
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <input
                    id="hm-overlay-color"
                    type="color"
                    aria-label="Choose background paint colour"
                    value={overlayColor}
                    onChange={(e) => {
                      const next = e.target.value;
                      setOverlayColor(next);
                      if (previewItem?.id === "preview-new") {
                        setPreviewItem({ ...previewItem, overlayColor: next });
                      }
                    }}
                    className="h-9 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                  />
                  {PAINT_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => {
                        setOverlayColor(preset.hex);
                        if (previewItem?.id === "preview-new") {
                          setPreviewItem({ ...previewItem, overlayColor: preset.hex });
                        }
                      }}
                      title={preset.label}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                        overlayColor.toLowerCase() === preset.hex
                          ? "border-slate-900 bg-white text-slate-900 shadow-sm"
                          : "border-slate-200 bg-white/70 text-slate-700 hover:bg-white"
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-black/20"
                        style={{ backgroundColor: preset.hex }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-3">
                  <label className="block text-[11px] font-semibold text-slate-700" htmlFor="hm-overlay-opacity">
                    Paint Colour Opacity: {overlayOpacity}%
                  </label>
                  <input
                    id="hm-overlay-opacity"
                    type="range"
                    min={0}
                    max={85}
                    step={5}
                    value={overlayOpacity}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setOverlayOpacity(next);
                      if (previewItem?.id === "preview-new") {
                        setPreviewItem({ ...previewItem, overlayOpacity: next });
                      }
                    }}
                    className="mt-1 w-full accent-[#c62828]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4">
                <label className="flex min-h-[32px] items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={videoMuted}
                    onChange={(e) => setVideoMuted(e.target.checked)}
                    className="h-6 w-6"
                  />
                  <span>Video Muted (Recommended)</span>
                </label>
                <label className="flex min-h-[32px] items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={videoLoop}
                    onChange={(e) => setVideoLoop(e.target.checked)}
                    className="h-6 w-6"
                  />
                  <span>Loop Video</span>
                </label>
              </div>

              <div>
                <label className="block font-bold text-slate-700" htmlFor="hm-alt">
                  Accessible Alt Text (Required for SEO &amp; Screen Readers)
                </label>
                <input
                  id="hm-alt"
                  required
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving || !uploadedUrls}
                className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#c62828] px-4 text-sm font-bold text-white hover:bg-[#b71c1c] disabled:opacity-50"
              >
                {saving ? "Saving..." : "2. Save Hero Media Item"}
              </button>
            </form>
          </section>
        )}

        <section
          className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-sm ${
            canEdit ? "xl:col-span-5" : "xl:col-span-12"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Eye className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
              <span>Desktop &amp; Mobile Preview</span>
            </h2>
            <div className="flex items-center gap-2">
              {previewItem && previewItem.id !== "preview-new" && (
                <Link
                  href={`${basePath}/preview?heroId=${encodeURIComponent(previewItem.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <span>Preview on Site</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
              )}
              <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setPreviewMode("desktop")}
                  className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-3 py-1.5 ${
                    previewMode === "desktop" ? "bg-white text-slate-900 shadow" : "text-slate-700"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode("mobile")}
                  className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-3 py-1.5 ${
                    previewMode === "mobile" ? "bg-white text-slate-900 shadow" : "text-slate-700"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-center rounded-2xl bg-slate-950 p-4">
            {previewItem ? (
              <div
                className={`relative overflow-hidden rounded-xl border border-slate-700 bg-slate-900 ${
                  previewMode === "desktop" ? "aspect-video w-full" : "aspect-[9/16] w-60"
                }`}
              >
                {previewItem.mediaType === "video" ? (
                  <video
                    src={previewItem.desktopUrl}
                    poster={previewItem.posterUrl || undefined}
                    width={640}
                    height={360}
                    muted={previewItem.videoMuted}
                    loop={previewItem.videoLoop}
                    autoPlay
                    playsInline
                    className="h-full w-full object-cover brightness-110 contrast-105"
                  />
                ) : (
                  <img
                    src={
                      previewMode === "mobile"
                        ? previewItem.mobileUrl || previewItem.posterUrl || previewItem.desktopUrl
                        : previewItem.desktopUrl
                    }
                    alt={previewItem.altText || previewItem.title || "Hero media preview"}
                    width={previewMode === "mobile" ? 240 : 640}
                    height={previewMode === "mobile" ? 427 : 360}
                    className="h-full w-full object-cover brightness-110 contrast-105"
                  />
                )}
                {/* Live Paint Colour Overlay */}
                <div
                  className="absolute inset-0 transition-colors duration-300"
                  style={{
                    backgroundColor: hexToRgba(
                      previewItem.overlayColor || "#0b1220",
                      (previewItem.overlayOpacity ?? 25) / 100
                    ),
                  }}
                />
                {/* Live Text + Digital Card Preview */}
                <div
                  className={`absolute inset-0 flex bg-gradient-to-r from-black/30 via-transparent to-transparent p-3.5 text-white ${
                    previewMode === "desktop" ? "items-center justify-between gap-3" : "flex-col justify-end"
                  }`}
                >
                  <div className={previewMode === "desktop" ? "max-w-[58%]" : "w-full"}>
                    <span className="inline-block rounded bg-[#c62828] px-2 py-0.5 text-[9px] font-bold uppercase">
                      {previewItem.mediaType === "video" ? "Video" : "Image"} · {previewItem.seasonTag}
                    </span>
                    <p className="mt-1 font-display text-sm font-extrabold leading-tight drop-shadow">
                      Your Trusted IT Partner in{" "}
                      <span className="text-[#f07832]">Kolhapur</span>
                    </p>
                    <p className="mt-1 line-clamp-2 text-[10px] text-slate-100 drop-shadow">
                      {previewItem.title} — Laptops, desktops, Wi-Fi gear &amp; genuine Microsoft keys.
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      <span className="rounded bg-[#15803d] px-2 py-0.5 text-[9px] font-bold">
                        WhatsApp
                      </span>
                      <span className="rounded bg-[#c62828] px-2 py-0.5 text-[9px] font-bold">
                        Call Now
                      </span>
                    </div>
                  </div>
                  {previewMode === "desktop" && (
                    <div className="w-[38%] shrink-0 rounded-lg border border-white/20 bg-white/95 p-2 text-slate-900 shadow-lg">
                      <div className="rounded bg-[#0b1220] px-2 py-1 text-white">
                        <p className="text-[8px] font-bold uppercase text-amber-300">Digital Card</p>
                        <p className="text-[10px] font-bold">Amit Gadgil</p>
                      </div>
                      <p className="mt-1.5 truncate text-[8px] text-slate-600">3rd Lane, Rajarampuri</p>
                      <p className="text-[8px] font-semibold text-emerald-700">+91 8446081010</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="py-12 text-xs text-slate-300">Select or upload media to preview.</p>
            )}
          </div>
        </section>
      </div>

      {/* Seasonal Schedule Timeline */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
          <Calendar className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
          <span>Seasonal Campaign Timeline</span>
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Seasonal sets activate automatically between their start and end dates, and return to Default afterward.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div
              key={`tl-${item.id}`}
              className={`rounded-xl border p-3 text-xs ${
                item.seasonTag === "Default"
                  ? "border-slate-200 bg-slate-50"
                  : "border-red-200 bg-red-50/40"
              }`}
            >
              <div className="flex items-center justify-between font-bold text-slate-900">
                <span>{item.seasonTag}</span>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] uppercase ${
                    item.status === "published" && item.isActive
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {item.isActive ? item.status : "inactive"}
                </span>
              </div>
              <p className="mt-1 truncate font-semibold text-slate-700">{item.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {item.seasonTag === "Default"
                  ? "Fallback whenever no seasonal set is active"
                  : `${item.startDate?.slice(0, 10) || "Immediate"} to ${item.endDate?.slice(0, 10) || "Ongoing"}`}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Edit Modal / Panel */}
      {editingItem && canEdit && (
        <section className="mt-6 rounded-2xl border-2 border-slate-900 bg-white p-6 text-xs shadow-lg">
          <h2 className="font-display text-base font-bold text-slate-900">
            Edit Hero Media: {editingItem.title}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block font-bold text-slate-700" htmlFor="edit-hm-title">
                Title
              </label>
              <input
                id="edit-hm-title"
                value={editingItem.title}
                onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700" htmlFor="edit-hm-season">
                Season Tag
              </label>
              <input
                id="edit-hm-season"
                value={editingItem.seasonTag}
                onChange={(e) => setEditingItem({ ...editingItem, seasonTag: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700" htmlFor="edit-hm-trans">
                Transition Style
              </label>
              <select
                id="edit-hm-trans"
                value={editingItem.transitionStyle}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    transitionStyle: e.target.value as HeroTransitionStyle,
                  })
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3"
              >
                <option value="ken_burns">Ken Burns Zoom</option>
                <option value="fade">Smooth Fade</option>
                <option value="slide">Horizontal Slide</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700" htmlFor="edit-hm-start">
                Start Date
              </label>
              <input
                id="edit-hm-start"
                type="date"
                value={editingItem.startDate?.slice(0, 10) || ""}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, startDate: e.target.value || null })
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700" htmlFor="edit-hm-end">
                End Date
              </label>
              <input
                id="edit-hm-end"
                type="date"
                value={editingItem.endDate?.slice(0, 10) || ""}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, endDate: e.target.value || null })
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700" htmlFor="edit-hm-alt">
                Alt Text
              </label>
              <input
                id="edit-hm-alt"
                value={editingItem.altText}
                onChange={(e) => setEditingItem({ ...editingItem, altText: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700" htmlFor="edit-hm-color">
                Background Paint Colour
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id="edit-hm-color"
                  type="color"
                  value={editingItem.overlayColor || "#0b1220"}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, overlayColor: e.target.value })
                  }
                  className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                />
                <span className="font-mono text-xs text-slate-600">
                  {editingItem.overlayColor || "#0b1220"}
                </span>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700" htmlFor="edit-hm-opacity">
                Paint Colour Opacity ({editingItem.overlayOpacity ?? 25}%)
              </label>
              <input
                id="edit-hm-opacity"
                type="range"
                min={0}
                max={85}
                step={5}
                value={editingItem.overlayOpacity ?? 25}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    overlayOpacity: Number(e.target.value),
                  })
                }
                className="mt-2.5 w-full accent-[#c62828]"
              />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => handlePatch(editingItem, editingItem)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#c62828] px-4 font-bold text-white"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save Changes</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="min-h-[40px] rounded-xl border border-slate-300 px-4 font-semibold"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {/* Drag & Drop Hero Queue */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-display text-base font-bold text-slate-900">
          Configured Hero Queue ({items.length}) — Drag &amp; Drop or Use Arrows to Reorder
        </h2>
        <div className="mt-4 space-y-3">
          {items.map((item, idx) => (
            <div
              key={item.id}
              draggable={canEdit}
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropReorder(idx)}
              className={`flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center ${
                dragIndex === idx ? "border-[#c62828] bg-red-50/30" : "border-slate-200"
              }`}
            >
              <div className="flex items-center gap-3.5">
                {canEdit && (
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-400" aria-hidden="true" />
                )}
                <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900">
                  {item.variants?.thumbnailWebp || item.posterUrl ? (
                    <img
                      src={item.variants?.thumbnailWebp || item.posterUrl}
                      alt={`${item.title} thumbnail`}
                      width={64}
                      height={48}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : item.mediaType === "video" ? (
                    <Film className="h-5 w-5 text-white" aria-hidden="true" />
                  ) : (
                    <ImageIcon className="h-5 w-5 text-white" aria-hidden="true" />
                  )}
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">
                    Season: <strong>{item.seasonTag}</strong>
                    {item.startDate || item.endDate
                      ? ` (${item.startDate?.slice(0, 10) || "..."} to ${item.endDate?.slice(0, 10) || "..."})`
                      : " (Always eligible)"}{" "}
                    · {item.transitionStyle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="min-h-[38px] rounded-lg border border-slate-300 px-3 text-xs font-semibold hover:bg-slate-50"
                >
                  Preview
                </button>
                <Link
                  href={`${basePath}/preview?heroId=${encodeURIComponent(item.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 px-3 text-xs font-semibold hover:bg-slate-50"
                >
                  <span>Preview on Site</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingItem(item)}
                      aria-label={`Edit ${item.title}`}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 px-3 text-xs font-semibold hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handlePatch(item, {
                          status: item.status === "published" ? "draft" : "published",
                        })
                      }
                      className={`min-h-[38px] rounded-lg px-3 text-xs font-bold ${
                        item.status === "published"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.status === "published" ? "Published" : "Draft — Publish"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePatch(item, { isActive: !item.isActive })}
                      className="min-h-[38px] rounded-lg border border-slate-300 px-3 text-xs font-semibold"
                    >
                      {item.isActive ? "Active" : "Disabled"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReorder(idx, -1)}
                      aria-label={`Move ${item.title} up`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-300"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReorder(idx, 1)}
                      aria-label={`Move ${item.title} down`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-300"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.title}`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {canEdit && archivedItems.length > 0 && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs">
          <h2 className="font-display text-sm font-bold text-slate-800">
            Recently Deleted Hero Media (30-Day Undo)
          </h2>
          <div className="mt-3 space-y-2">
            {archivedItems.map((arch) => (
              <div
                key={arch.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5"
              >
                <span>
                  <strong>{arch.title}</strong> ({arch.seasonTag})
                </span>
                <button
                  type="button"
                  onClick={() => handleRestore(arch.id)}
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
        title="Delete Hero Media Item?"
        description="This item will be removed from the live storefront and kept in the 30-day undo archive."
        itemName={deleteTarget?.title}
        confirmLabel="Move to Trash"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
