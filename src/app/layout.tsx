import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { PublicRuntimeShell } from "@/components/layout/PublicRuntimeShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { readCmsState } from "@/lib/db";
import { resolveActiveHeroMedia } from "@/lib/media-scheduler";
import { buildHomepageGraphJsonLd, getSiteUrl, resolveLastUpdatedIso } from "@/lib/seo";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Shree Enterprises Kolhapur | Computers, Hardware & IT",
  description:
    "Shree Enterprises in Rajarampuri, Kolhapur offers Dell, HP & Lenovo laptops, desktops, Intel hardware, D-Link/Cisco LAN, and genuine Microsoft & AVG software.",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32", type: "image/x-icon" },
      { url: "/assets/icons/favicon.svg", type: "image/svg+xml" },
      { url: "/assets/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/assets/icons/icon-192.png",
  },
  verification: process.env.NEXT_PUBLIC_GSC_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION }
    : undefined,
};

export const viewport: Viewport = {
  themeColor: "#0b1220",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const hdrs = await headers();
  const nonce = hdrs.get("x-nonce") || undefined;
  const pathname = hdrs.get("x-pathname") || "";
  const isPortalRoute =
    hdrs.get("x-portal-route") === "1" || pathname.startsWith("/portal-internal");
  const gaId = process.env.NEXT_PUBLIC_GA_ID || process.env.NEXT_PUBLIC_GA4_ID;
  const gtmId = process.env.NEXT_PUBLIC_GTM_ID;

  let homeGraphSchema: Record<string, unknown> | null = null;
  if (!isPortalRoute && pathname === "/") {
    const state = await readCmsState();
    const { items: heroMedia } = resolveActiveHeroMedia(state.heroMedia);
    const homeFaqs = state.faqs.filter((f) => f.isActive && f.pageScope === "home");
    const override = state.pageSeo.find((p) => p.routePath === "/");
    const pageTitle =
      override?.seoTitle || "Shree Enterprises Kolhapur | Computers, Hardware & Software";
    const pageDescription =
      override?.metaDescription ||
      "Trusted IT store in 3rd Lane, Rajarampuri, Kolhapur. Desktops, laptops, Intel hardware, D-Link & Cisco networking, Microsoft & AVG Reseller.";
    const dateModified = resolveLastUpdatedIso({
      shopCard: state.shopCard,
      settings: state.settings,
      faqs: homeFaqs,
    });

    homeGraphSchema = buildHomepageGraphJsonLd({
      pageTitle,
      pageDescription,
      shopCard: state.shopCard,
      settings: state.settings,
      categories: state.categories,
      brands: state.brands,
      faqs: homeFaqs,
      heroMedia,
      dateModified,
    });
  }

  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/assets/fonts/inter-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/assets/fonts/manrope-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {!isPortalRoute && (
          <link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml" />
        )}
        {homeGraphSchema ? <JsonLd data={homeGraphSchema} /> : null}
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[var(--bg-primary)] text-[var(--ink-primary)] antialiased selection:bg-[#c62828] selection:text-white"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-[#c62828] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>

        <ToastProvider>
          {isPortalRoute ? (
            children
          ) : (
            <PublicRuntimeShell gaId={gaId} gtmId={gtmId} nonce={nonce}>
              {children}
            </PublicRuntimeShell>
          )}
        </ToastProvider>
      </body>
    </html>
  );
}
