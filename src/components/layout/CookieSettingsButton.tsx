"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { openCookiePreferences } from "@/lib/consent";

export function CookieSettingsButton({
  className = "",
  label = "Cookie Preferences",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={openCookiePreferences}
      className={
        className ||
        "inline-flex min-h-[24px] items-center gap-1.5 text-slate-300 underline decoration-slate-600 underline-offset-2 hover:text-white"
      }
    >
      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

