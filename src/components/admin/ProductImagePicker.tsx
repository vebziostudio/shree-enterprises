"use client";

import React, { useState } from "react";
import { Globe, ImagePlus, Link2, Loader2, Search, Upload } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";

interface ImageCandidate {
  url: string;
  thumbnailUrl: string;
  title: string;
  width: number;
  height: number;
  sourceDomain: string;
}

export function ProductImagePicker({
  imageUrl,
  altText,
  productName,
  brandName,
  urlCandidates = [],
  uploading,
  onUploadFile,
  onImageSaved,
  onError,
  onMessage,
}: {
  imageUrl: string;
  altText: string;
  productName: string;
  brandName: string;
  urlCandidates?: string[];
  uploading: boolean;
  onUploadFile: (file: File) => void;
  onImageSaved: (desktopUrl: string) => void;
  onError: (err: string) => void;
  onMessage: (msg: string) => void;
}) {
  const [imgTab, setImgTab] = useState<"upload" | "search" | "url">("upload");
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [savingRemote, setSavingRemote] = useState<string | null>(null);
  const [pasteUrl, setPasteUrl] = useState("");
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [results, setResults] = useState<ImageCandidate[]>([]);

  const handleSearch = async () => {
    const q = (searchQuery || `${brandName} ${productName}`).trim();
    if (!q) {
      onError("Enter a product name first to search HD images.");
      return;
    }
    setSearchQuery(q);
    setSearching(true);
    setSearchNotice(null);
    onError("");
    try {
      const res = await adminFetch("/api/admin/catalog/images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "search", query: q }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Image search failed.");
        return;
      }
      if (!data.configured) {
        setSearchNotice(data.message || "Image search API not configured.");
        setResults([]);
        return;
      }
      setResults(data.results || []);
      if ((data.results || []).length === 0) {
        setSearchNotice("No HD images found for that query. Try a shorter product name.");
      }
    } catch {
      onError("Network error while searching images.");
    } finally {
      setSearching(false);
    }
  };

  const handleSaveRemoteImage = async (targetUrl: string) => {
    if (!targetUrl.trim()) return;
    setSavingRemote(targetUrl);
    onError("");
    try {
      const res = await adminFetch("/api/admin/catalog/images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "fetch_store",
          url: targetUrl.trim(),
          hintName: `${brandName}-${productName}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Could not download and optimize that image.");
        return;
      }
      onImageSaved(data.desktopUrl);
      const savedKb = Math.max(1, Math.round((data.fileSizeBytes || 0) / 1024));
      const origKb = data.originalSizeBytes
        ? Math.max(1, Math.round(data.originalSizeBytes / 1024))
        : 0;
      onMessage(
        origKb
          ? `HD image compressed (${origKb} KB → ${savedKb} KB WebP, ${data.width}×${data.height}) & saved.`
          : `HD image compressed to ${savedKb} KB WebP (${data.width}×${data.height}) & saved.`
      );
      setPasteUrl("");
    } catch {
      onError("Network error while saving remote image.");
    } finally {
      setSavingRemote(null);
    }
  };

  const showCandidates = urlCandidates.length > 0 && imgTab === "search" && results.length === 0;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-slate-700">
          Product Image <span className="text-[#c62828]">(Required)</span> — 1200×800 WebP, max 5 MB
        </span>
        <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setImgTab("upload")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 ${
              imgTab === "upload" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            Upload
          </button>
          <button
            type="button"
            onClick={() => setImgTab("search")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 ${
              imgTab === "search" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            <Search className="h-3 w-3" aria-hidden="true" />
            Find HD
          </button>
          <button
            type="button"
            onClick={() => setImgTab("url")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 ${
              imgTab === "url" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            <Link2 className="h-3 w-3" aria-hidden="true" />
            Paste URL
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={altText || productName || "Product preview"}
            width={56}
            height={40}
            className="h-10 w-14 shrink-0 rounded-lg border border-slate-200 object-cover"
          />
        ) : (
          <div
            aria-label="No product image selected"
            className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400"
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
          </div>
        )}

        {imgTab === "upload" && (
          <div className="flex flex-1 items-center gap-2">
            <input
              id="pr-img"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadFile(f);
              }}
              className="block w-full rounded-xl border border-slate-300 bg-white p-1.5 text-xs"
            />
            {uploading && <Loader2 className="h-4 w-4 animate-spin text-slate-500" aria-hidden="true" />}
          </div>
        )}

        {imgTab === "search" && (
          <div className="flex flex-1 items-center gap-2">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`${brandName} ${productName}`.trim() || "e.g. Dell Inspiron 15 3520"}
              className="min-h-[38px] flex-1 rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
            />
            <button
              type="button"
              disabled={searching}
              onClick={handleSearch}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-900 px-3 font-bold text-white disabled:opacity-60"
            >
              {searching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Search</span>
            </button>
          </div>
        )}

        {imgTab === "url" && (
          <div className="flex flex-1 items-center gap-2">
            <input
              type="url"
              value={pasteUrl}
              onChange={(e) => setPasteUrl(e.target.value)}
              placeholder="https://.../product-photo.jpg"
              className="min-h-[38px] flex-1 rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
            />
            <button
              type="button"
              disabled={Boolean(savingRemote) || !pasteUrl.trim()}
              onClick={() => handleSaveRemoteImage(pasteUrl)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-900 px-3 font-bold text-white disabled:opacity-60"
            >
              {savingRemote ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <span>Save HD</span>
              )}
            </button>
          </div>
        )}
      </div>

      {imgTab === "search" && searchNotice && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          {searchNotice}
        </p>
      )}

      {imgTab === "search" && results.length > 0 && (
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 sm:grid-cols-4">
          {results.map((item) => (
            <button
              key={item.url}
              type="button"
              disabled={Boolean(savingRemote)}
              onClick={() => handleSaveRemoteImage(item.url)}
              className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white text-left transition hover:border-[#c62828]"
            >
              <img
                src={item.thumbnailUrl}
                alt={item.title}
                className="h-20 w-full object-cover"
                loading="lazy"
              />
              <div className="p-1.5 text-[10px]">
                <p className="truncate font-bold text-slate-800">{item.sourceDomain}</p>
                <p className="text-slate-500">
                  {savingRemote === item.url
                    ? "Saving..."
                    : item.width && item.height
                      ? `${item.width}×${item.height}px`
                      : "Use Image"}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {(showCandidates || (urlCandidates.length > 0 && imgTab === "url")) && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
          <p className="mb-1.5 text-[11px] font-bold text-slate-700">
            Images found from product URL (click to download &amp; optimize):
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {urlCandidates.slice(0, 8).map((cUrl) => (
              <button
                key={cUrl}
                type="button"
                disabled={Boolean(savingRemote)}
                onClick={() => handleSaveRemoteImage(cUrl)}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white transition hover:border-[#c62828]"
              >
                <img
                  src={cUrl}
                  alt="Fetched candidate"
                  className="h-16 w-full object-cover"
                  loading="lazy"
                />
                <span className="block truncate px-1 py-0.5 text-[10px] font-semibold text-slate-600">
                  {savingRemote === cUrl ? "Saving..." : "Use this"}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

