"use client";

export function getCsrfCookie(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)shree_admin_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

export async function adminFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers || {});
  if (method !== "GET" && method !== "HEAD") {
    const csrf = getCsrfCookie();
    if (csrf) headers.set("X-CSRF-Token", csrf);
  }
  return fetch(input, { ...init, headers, credentials: "same-origin" });
}

