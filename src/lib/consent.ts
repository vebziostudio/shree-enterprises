export const CONSENT_STORAGE_KEY = "shree_cookie_consent_v1";
export const CONSENT_CHANGED_EVENT = "shree:consent-changed";
export const OPEN_COOKIE_PREFERENCES_EVENT = "shree:open-cookie-preferences";

export interface CookieConsentState {
  version: 1;
  necessary: true;
  analytics: boolean;
  updatedAt: string;
}

export function readConsentState(): CookieConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (parsed.version !== 1 || typeof parsed.analytics !== "boolean") return null;
    return {
      version: 1,
      necessary: true,
      analytics: parsed.analytics,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveConsentState(analytics: boolean): CookieConsentState {
  const next: CookieConsentState = {
    version: 1,
    necessary: true,
    analytics,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable (private mode / quota); keep in-memory event dispatch
    }
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: next }));
  }

  return next;
}

export function openCookiePreferences() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_COOKIE_PREFERENCES_EVENT));
}

