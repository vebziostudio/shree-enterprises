"use client";

import { useEffect, useState } from "react";

export function useUnsavedAutosave<T>(options: {
  storageKey: string;
  data: T;
  isDirty: boolean;
  onRestore?: (saved: T) => void;
}) {
  const { storageKey, data, isDirty } = options;
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const [hasDraftToRestore, setHasDraftToRestore] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const existing = window.sessionStorage.getItem(storageKey);
      if (existing) {
        const raf = window.requestAnimationFrame(() => setHasDraftToRestore(true));
        return () => window.cancelAnimationFrame(raf);
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  // Warn before leaving page when unsaved changes exist
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  // Autosave draft every 30 seconds when dirty
  useEffect(() => {
    if (!isDirty) return;
    const timer = window.setInterval(() => {
      try {
        window.sessionStorage.setItem(
          storageKey,
          JSON.stringify({ savedAt: Date.now(), data })
        );
        const nowStr = new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        setSavedLabel(`Draft saved at ${nowStr}`);
      } catch {
        // ignore storage quota errors
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [storageKey, data, isDirty]);

  const restoreDraft = () => {
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { data?: T };
      if (parsed.data && options.onRestore) {
        options.onRestore(parsed.data);
      }
      setHasDraftToRestore(false);
    } catch {
      // ignore
    }
  };

  const clearDraft = () => {
    try {
      window.sessionStorage.removeItem(storageKey);
      setHasDraftToRestore(false);
      setSavedLabel("Saved");
    } catch {
      // ignore
    }
  };

  return {
    savedLabel,
    hasDraftToRestore,
    restoreDraft,
    clearDraft,
  };
}

