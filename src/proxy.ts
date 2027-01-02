import { NextRequest, NextResponse } from "next/server";
import {
  getAdminRoutePath,
  getAdminSigningSecret,
  SESSION_COOKIE_NAME,
} from "@/lib/constants";

async function computePortalGateHmac(): Promise<string> {
  const secret = getAdminSigningSecret();
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("shree-portal-gate-v1"));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function isLocalOrLanHost(hostHeader: string): boolean {
  const hostname = hostHeader.split(":")[0]?.trim().toLowerCase() || "";
  if (!hostname) return true;
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]") return true;
  if (hostname.startsWith("10.") || hostname.startsWith("192.168.")) return true;
  const m = hostname.match(/^172\.(\d{1,3})\./);
  if (m) {
    const oct = Number(m[1]);
    if (oct >= 16 && oct <= 31) return true;
  }
  return false;
}

function createCspHeader(
  nonce: string,
  upgradeInsecure: boolean,
  isPrivateAdmin: boolean
): string {
  const cdnOrigin = (process.env.MEDIA_CDN_ORIGIN || "").trim();
  const extraMedia = cdnOrigin ? ` ${cdnOrigin}` : "";
  const isDev = process.env.NODE_ENV !== "production";
  const devEval = isDev ? " 'unsafe-eval'" : "";
  const styleSrc = isDev ? "'self' 'unsafe-inline'" : `'self' 'nonce-${nonce}'`;

  if (isPrivateAdmin) {
    const adminDirectives = [
      "default-src 'self'",
      `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${devEval}`,
      `style-src ${styleSrc}`,
      "style-src-attr 'unsafe-inline'",
      `img-src 'self' data: blob: https://res.cloudinary.com https://*.supabase.co${extraMedia}`,
      `media-src 'self' blob: https://res.cloudinary.com https://*.supabase.co${extraMedia}`,
      "font-src 'self'",
      "connect-src 'self' https://res.cloudinary.com https://*.supabase.co",
      "frame-src 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      upgradeInsecure ? "upgrade-insecure-requests" : "",
    ].filter(Boolean);
    return adminDirectives.join("; ");
  }

  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${devEval} https://challenges.cloudflare.com https://js.hcaptcha.com https://www.googletagmanager.com`,
    `style-src ${styleSrc}`,
    "style-src-attr 'unsafe-inline'",
    `img-src 'self' data: blob: https://res.cloudinary.com https://*.supabase.co${extraMedia}`,
    `media-src 'self' blob: https://res.cloudinary.com https://*.supabase.co${extraMedia}`,
    "font-src 'self'",
    "connect-src 'self' https://challenges.cloudflare.com https://hcaptcha.com https://www.google-analytics.com https://www.googletagmanager.com https://res.cloudinary.com https://*.supabase.co",
    "frame-src https://www.google.com https://maps.google.com https://challenges.cloudflare.com https://newassets.hcaptcha.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    upgradeInsecure ? "upgrade-insecure-requests" : "",
  ].filter(Boolean);

  return directives.join("; ");
}

function applySecurityHeaders(
  res: NextResponse,
  nonce: string,
  isPrivateAdmin: boolean,
  upgradeInsecure: boolean
) {
  res.headers.set(
    "Content-Security-Policy",
    createCspHeader(nonce, upgradeInsecure, isPrivateAdmin)
  );
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set(
    "Referrer-Policy",
    isPrivateAdmin ? "no-referrer" : "strict-origin-when-cross-origin"
  );
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
  );
  res.headers.set(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains; preload"
  );
  if (isPrivateAdmin) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
    res.headers.set("Cache-Control", "no-store, max-age=0");
  }
  return res;
}

export async function proxy(req: NextRequest) {
  if (req.headers.get("upgrade")?.toLowerCase() === "websocket") {
    return NextResponse.next();
  }

  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/_next/")) {
    return NextResponse.next();
  }

  const forwardedProto = (req.headers.get("x-forwarded-proto") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const hostHeader = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "")
    .split(",")[0]
    .trim();

  // Enforce HTTPS on public production origins while preserving local/LAN HTTP verification
  if (
    process.env.NODE_ENV === "production" &&
    forwardedProto === "http" &&
    !isLocalOrLanHost(hostHeader)
  ) {
    const fallbackSite = (
      process.env.NEXT_PUBLIC_SITE_URL || "https://www.shreeenterpriseskop.com"
    ).trim();
    const targetBase = new URL(fallbackSite);
    const httpsUrl = new URL(`${req.nextUrl.pathname}${req.nextUrl.search}`, targetBase.origin);
    const redir = NextResponse.redirect(httpsUrl, 308);
    redir.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload"
    );
    return redir;
  }

  const isHttps = forwardedProto === "https" || req.nextUrl.protocol === "https:";
  const upgradeInsecure = process.env.NODE_ENV === "production" && isHttps;

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-pathname", pathname);
  requestHeaders.delete("x-portal-route");

  const secretAdminPath = getAdminRoutePath();

  // Always block legacy /admin paths immediately with 404
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const res = new NextResponse("Not Found", { status: 404 });
    return applySecurityHeaders(res, nonce, true, upgradeInsecure);
  }

  const isInternalPortal =
    pathname === "/portal-internal" || pathname.startsWith("/portal-internal/");
  const isSecretPortal =
    pathname === secretAdminPath || pathname.startsWith(`${secretAdminPath}/`);

  if (isInternalPortal || isSecretPortal) {
    const gateHmac = await computePortalGateHmac();
    const hasValidPortalGate = req.headers.get("x-shree-portal-gate") === gateHmac;

    if (isInternalPortal && !hasValidPortalGate) {
      const res = new NextResponse("Not Found", { status: 404 });
      return applySecurityHeaders(res, nonce, true, upgradeInsecure);
    }

    requestHeaders.set("x-portal-route", "1");
    requestHeaders.set(
      "Content-Security-Policy",
      createCspHeader(nonce, upgradeInsecure, true)
    );

    if (isInternalPortal && hasValidPortalGate) {
      const res = NextResponse.next({ request: { headers: requestHeaders } });
      return applySecurityHeaders(res, nonce, true, upgradeInsecure);
    }

    const subPath = pathname.slice(secretAdminPath.length) || "";

    requestHeaders.set("x-shree-portal-gate", gateHmac);

    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = `/portal-internal${subPath}`;
    const res = NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } });
    return applySecurityHeaders(res, nonce, true, upgradeInsecure);
  }

  requestHeaders.delete("x-shree-portal-gate");

  // Gate /api/admin/* endpoints (except public auth entry endpoints)
  if (pathname.startsWith("/api/admin")) {
    const publicAdminApis = new Set([
      "/api/admin/auth/login",
      "/api/admin/auth/logout",
      "/api/admin/auth/forgot-password",
      "/api/admin/auth/reset-password",
    ]);
    if (!publicAdminApis.has(pathname)) {
      const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
      if (!token || !token.includes(".")) {
        return applySecurityHeaders(
          NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
          nonce,
          true,
          upgradeInsecure
        );
      }
    }
    return applySecurityHeaders(
      NextResponse.next({ request: { headers: requestHeaders } }),
      nonce,
      true,
      upgradeInsecure
    );
  }

  const cspHeader = createCspHeader(nonce, upgradeInsecure, false);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  return applySecurityHeaders(
    NextResponse.next({ request: { headers: requestHeaders } }),
    nonce,
    false,
    upgradeInsecure
  );
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico).*)"],
};
