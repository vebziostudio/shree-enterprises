import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import AxeBuilder from "axe-core";

const PORT = 4189;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_PATH = (process.env.ADMIN_ROUTE_PATH || "/se-manage-9x4k").replace(/\/$/, "");

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function decodeBase32(input) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = input.replace(/=+$/, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const output = [];
  for (const char of cleaned) {
    const idx = alphabet.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function computeTotpCode(secretBase32) {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(Date.now() / 30000);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

async function waitForServerReady(url, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("Next.js server failed to start in time");
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const privDir = path.join(process.cwd(), "private_uploads");
  fs.rmSync(dataDir, { recursive: true, force: true });
  fs.rmSync(privDir, { recursive: true, force: true });

  const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    stdio: "pipe",
    env: {
      ...process.env,
      NODE_ENV: "production",
      ADMIN_ROUTE_PATH: ADMIN_PATH,
      ADMIN_SESSION_SECRET:
        process.env.ADMIN_SESSION_SECRET ||
        "e2e-test-session-secret-0123456789abcdef0123456789abcdef012345",
      LEAD_ENCRYPTION_KEY:
        process.env.LEAD_ENCRYPTION_KEY ||
        "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      MEDIA_SIGNING_SECRET:
        process.env.MEDIA_SIGNING_SECRET || "e2e-test-media-signing-secret-0123456789abcdef",
      ADMIN_SEED_EMAIL: process.env.ADMIN_SEED_EMAIL || "shreeenterprise1010@gmail.com",
      ADMIN_SEED_PASSWORD: process.env.ADMIN_SEED_PASSWORD || "Shree@Kolhapur2026!",
    },
  });

  let browser;
  try {
    await waitForServerReady(`${BASE}/`);

    // 1. Verify Security Headers & Hidden Admin Probes
    const homeRes = await fetch(`${BASE}/`);
    assert.equal(homeRes.status, 200, "/ should return 200");
    const csp = homeRes.headers.get("content-security-policy") || "";
    assert.ok(csp.includes("nonce-"), "CSP must include per-request nonce");
    assert.equal(homeRes.headers.get("x-frame-options"), "DENY", "X-Frame-Options must be DENY");
    assert.equal(homeRes.headers.get("x-content-type-options"), "nosniff", "nosniff header required");
    assert.ok(
      (homeRes.headers.get("strict-transport-security") || "").includes("max-age=31536000"),
      "HSTS header required"
    );

    const lanHttpRes = await fetch(`${BASE}/`, { headers: { Host: "172.30.244.33:3000" } });
    const lanCsp = lanHttpRes.headers.get("content-security-policy") || "";
    assert.ok(!lanCsp.includes("upgrade-insecure-requests"), "HTTP LAN access must not force HTTPS upgrade");

    const httpsProxyRes = await fetch(`${BASE}/`, { headers: { "x-forwarded-proto": "https" } });
    const httpsCsp = httpsProxyRes.headers.get("content-security-policy") || "";
    assert.ok(httpsCsp.includes("upgrade-insecure-requests"), "HTTPS origin must enforce upgrade-insecure-requests");

    const publicHttpRedir = await fetch(`${BASE}/`, {
      redirect: "manual",
      headers: {
        "x-forwarded-proto": "http",
        "x-forwarded-host": "www.shreeenterpriseskop.com",
      },
    });
    assert.equal(publicHttpRedir.status, 308, "Public HTTP origin must redirect 308 to HTTPS");
    assert.ok(
      (publicHttpRedir.headers.get("location") || "").startsWith("https://"),
      "HTTPS redirect target must use https://"
    );

    const probeAdmin = await fetch(`${BASE}/admin`);
    assert.equal(probeAdmin.status, 404, "Public /admin path must return 404");
    const probePortal = await fetch(`${BASE}/portal-internal`);
    assert.equal(probePortal.status, 404, "Direct /portal-internal path must return 404");

    const notFoundRes = await fetch(`${BASE}/non-existent-route-404-check`);
    assert.equal(notFoundRes.status, 404, "Missing route must return 404");
    const notFoundHtml = await notFoundRes.text();
    assert.ok(notFoundHtml.includes("Go to Homepage"), "Custom 404 page must offer Go to Homepage CTA");

    const robotsTxt = await (await fetch(`${BASE}/robots.txt`)).text();
    assert.ok(robotsTxt.includes("/portal-internal/"), "robots.txt must disallow /portal-internal/");
    assert.ok(robotsTxt.includes("/admin/"), "robots.txt must disallow /admin/");
    assert.ok(robotsTxt.includes("/api/"), "robots.txt must disallow /api/");
    assert.ok(!robotsTxt.includes(ADMIN_PATH), "robots.txt must not disclose secret admin path");

    // 2. Verify SEO / GEO / Favicon / Manifest / API endpoints
    for (const p of [
      "/sitemap.xml",
      "/robots.txt",
      "/llms.txt",
      "/favicon.ico",
      "/assets/icons/favicon.svg",
      "/site.webmanifest",
      "/api/vcard",
      "/api/qr?mode=vcard",
    ]) {
      const res = await fetch(`${BASE}${p}`);
      assert.equal(res.status, 200, `${p} should return 200`);
    }

    const llmsTxt = await (await fetch(`${BASE}/llms.txt`)).text();
    assert.ok(llmsTxt.includes("Shree Enterprises"), "/llms.txt should mention Shree Enterprises");
    assert.ok(llmsTxt.includes("Amit Gadgil"), "/llms.txt should mention Amit Gadgil");

    const sitemapXml = await (await fetch(`${BASE}/sitemap.xml`)).text();
    assert.ok(sitemapXml.includes("/computers-laptops-kolhapur"), "sitemap should include category page");
    assert.ok(sitemapXml.includes("/brands/avg"), "sitemap should include brand pages");
    assert.ok(
      sitemapXml.includes("/services/bulk-quotes-schools-offices-clinics"),
      "sitemap should use canonical bulk-quotes URL"
    );

    // 3. Verify 301 Redirects
    for (const oldPath of ["/privacy.html", "/services/bulk-quotes-for-schools-offices-clinics"]) {
      const redirRes = await fetch(`${BASE}${oldPath}`, { redirect: "manual" });
      assert.ok([301, 308].includes(redirRes.status), `${oldPath} should permanently redirect`);
    }

    // 4. Verify unauthenticated admin guard
    const unauthApi = await fetch(`${BASE}/api/admin/leads`);
    assert.ok([401, 403].includes(unauthApi.status), "Unauthenticated /api/admin/leads must return 401/403");

    const executablePath = findChromeExecutable();
    browser = await chromium.launch({
      executablePath,
      headless: true,
    });

    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    const consoleErrors = [];
    page.on("pageerror", (err) => consoleErrors.push(`[${page.url()}] ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(`[${page.url()}] ${msg.text()}`);
    });

    // 5. Audit all public routes for HTTP 200, H1, Title (50-60), Meta Description (140-160), OG/Twitter, Dead Links & Assets
    const routes = [
      "/",
      "/computers-laptops-kolhapur",
      "/computer-hardware-peripherals-kolhapur",
      "/networking-wifi-lan-kolhapur",
      "/genuine-software-microsoft-office-kolhapur",
      "/brands/avg",
      "/brands/dell",
      "/brands/hp",
      "/brands/lenovo",
      "/brands/intel",
      "/brands/benq",
      "/brands/logitech",
      "/brands/microsoft",
      "/brands/compaq",
      "/brands/d-link",
      "/brands/creative",
      "/brands/cisco-systems",
      "/services/bulk-quotes-schools-offices-clinics",
      "/about",
      "/contact",
      "/gallery",
      "/faq",
      "/blog",
      "/blog/buying-guide-for-students-in-kolhapur",
      "/blog/best-laptop-for-tally-and-gst-billing",
      "/blog/wifi-setup-for-small-offices-kolhapur",
      "/areas/rajarampuri",
      "/areas/shahupuri",
      "/areas/tarabai-park",
      "/areas/kolhapur",
      "/privacy",
      "/terms",
    ];

    const seenTitles = new Set();
    const internalTargetsToCheck = new Set();
    for (const r of routes) {
      const resp = await page.goto(`${BASE}${r}`, { waitUntil: "networkidle" });
      assert.equal(resp?.status(), 200, `Route ${r} failed status check`);

      const seoAudit = await page.evaluate(() => {
        const h1s = document.querySelectorAll("h1").length;
        const title = document.title;
        const desc = document.querySelector('meta[name="description"]')?.getAttribute("content") || "";
        const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute("content") || "";
        const ogDesc = document.querySelector('meta[property="og:description"]')?.getAttribute("content") || "";
        const ogType = document.querySelector('meta[property="og:type"]')?.getAttribute("content") || "";
        const ogUrl = document.querySelector('meta[property="og:url"]')?.getAttribute("content") || "";
        const ogImage = document.querySelector('meta[property="og:image"]')?.getAttribute("content") || "";
        const twCard = document.querySelector('meta[name="twitter:card"]')?.getAttribute("content") || "";
        const preloads = Array.from(document.querySelectorAll('head link[rel="preload"][as="font"]')).map(
          (l) => l.getAttribute("href") || ""
        );
        const schemas = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
          (s) => JSON.parse(s.textContent || "{}")
        );
        const localLinks = Array.from(document.querySelectorAll("a[href^='/'], img[src^='/'], link[href^='/']")).map(
          (el) => el.getAttribute("href") || el.getAttribute("src") || ""
        );
        return {
          h1s,
          title,
          desc,
          ogTitle,
          ogDesc,
          ogType,
          ogUrl,
          ogImage,
          twCard,
          preloads,
          schemasCount: schemas.length,
          localLinks,
        };
      });

      assert.equal(seoAudit.h1s, 1, `Route ${r} must have exactly 1 <h1> (got ${seoAudit.h1s})`);
      assert.ok(
        seoAudit.title.length >= 50 && seoAudit.title.length <= 60,
        `Route ${r} title length must be 50-60 chars (got ${seoAudit.title.length}: "${seoAudit.title}")`
      );
      assert.ok(
        seoAudit.desc.length >= 140 && seoAudit.desc.length <= 160,
        `Route ${r} description length must be 140-160 chars (got ${seoAudit.desc.length})`
      );
      assert.ok(!seenTitles.has(seoAudit.title), `Duplicate title on ${r}: ${seoAudit.title}`);
      seenTitles.add(seoAudit.title);
      assert.ok(seoAudit.ogTitle && seoAudit.ogDesc && seoAudit.ogType === "website" && seoAudit.ogUrl && seoAudit.ogImage, `Missing OG metadata on ${r}`);
      assert.equal(seoAudit.twCard, "summary_large_image", `Missing Twitter summary_large_image on ${r}`);
      assert.ok(
        seoAudit.preloads.includes("/assets/fonts/inter-latin.woff2") &&
          seoAudit.preloads.includes("/assets/fonts/manrope-latin.woff2"),
        `Critical WOFF2 font preloads missing on ${r}`
      );

      for (const rawTarget of seoAudit.localLinks) {
        const clean = rawTarget.split("#")[0];
        if (clean && !clean.startsWith("/_next/")) {
          internalTargetsToCheck.add(clean);
        }
      }
      if (seoAudit.ogImage) {
        try {
          const parsedOg = new URL(seoAudit.ogImage);
          internalTargetsToCheck.add(parsedOg.pathname);
        } catch {
          // ignore
        }
      }
    }

    // Dead-link & asset check across all discovered internal links, assets, and OG images
    for (const target of internalTargetsToCheck) {
      const res = await fetch(`${BASE}${target}`);
      assert.equal(res.status, 200, `Dead internal link or asset detected: ${target} -> HTTP ${res.status}`);
    }

    // 6. Section 2 UI/UX Fixes Verification (Mobile 360px vs Desktop 1280px)
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);

    const mobileAudit = await page.evaluate(() => {
      const bodyText = document.body.innerText;
      const videoCount = document.querySelectorAll("section video").length;
      const waWrap = document.querySelector(".floating-wa-wrap");
      const waHidden = waWrap ? waWrap.className.includes("opacity-0") : true;
      return {
        hasPlaceholderLabel: bodyText.includes("Placeholder - Verify in Admin"),
        hasPauseBackdrop: bodyText.includes("Pause Backdrop"),
        videoCount,
        waHidden,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });

    assert.equal(mobileAudit.hasPlaceholderLabel, false, "Placeholder labels must never appear on site");
    assert.equal(mobileAudit.hasPauseBackdrop, false, "Pause Backdrop control must not appear on public site");
    assert.equal(mobileAudit.videoCount, 0, "Hero video must NOT render in DOM on 360px mobile");
    assert.equal(mobileAudit.waHidden, true, "Floating WhatsApp must stay hidden near mobile hero/header CTAs");
    assert.equal(mobileAudit.overflow, false, "Horizontal overflow detected at 360px");

    for (const width of [768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 820 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      assert.equal(overflow, false, `Horizontal overflow detected at ${width}px`);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(300);
    const desktopVideoCount = await page.locator("section video").count();
    assert.ok(desktopVideoCount >= 1, "Hero desktop <video> should load on 1280px desktop");

    // 6b. Verify automatic header mode transitions cleanly between Dark Navy Hero & Solid White on scroll/hash
    const topMode = await page.locator("header").getAttribute("data-header-mode");
    assert.equal(topMode, "dark-hero", "Top Hero header must render in dark-hero frosted mode");

    await page.goto(`${BASE}/about`, { waitUntil: "networkidle" });
    await page.locator('header nav a[href="/#brands"]').click();
    await page.waitForURL("**/#brands", { timeout: 10_000 });
    await page.waitForFunction(
      () => {
        const hdr = document.querySelector("header");
        return hdr && !hdr.className.includes("text-white");
      },
      { timeout: 3000 }
    );
    const navHeaderAudit = await page.evaluate(() => {
      const hdr = document.querySelector("header");
      return {
        mode: hdr?.getAttribute("data-header-mode"),
        hasDarkText: hdr ? hdr.className.includes("text-slate-900") : false,
        hasSolidBg: hdr ? hdr.className.includes("bg-white/95") : false,
      };
    });
    assert.equal(navHeaderAudit.mode, "solid-light", "Header must auto-switch to solid-light mode on /#brands");
    assert.equal(navHeaderAudit.hasDarkText, true, "Header must use dark text when navigated to /#brands");
    assert.equal(navHeaderAudit.hasSolidBg, true, "Header must use solid white background when navigated to /#brands");

    // Check raw SSR HTML <head> delivered cleanly without JS execution (Googlebot/GPTBot/SAGE view)
    const rawSsrHtml = await (await fetch(`${BASE}/`)).text();
    const headChunk = rawSsrHtml.split("</head>")[0] || "";
    assert.ok(/rel="canonical"/i.test(headChunk), "SSR <head> must contain canonical link");
    assert.ok(/hreflang="en-IN"/i.test(headChunk), "SSR <head> must contain hreflang=en-IN");
    assert.ok(/hreflang="x-default"/i.test(headChunk), "SSR <head> must contain hreflang=x-default");
    assert.ok(/rel="sitemap"/i.test(headChunk), "SSR <head> must contain sitemap link");
    assert.ok(/<script[^>]+application\/ld\+json/i.test(headChunk), "SSR <head> must contain JSON-LD @graph");

    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    try {
      await page.waitForSelector('head link[rel="alternate"][hreflang="en-IN"]', {
        state: "attached",
        timeout: 12000,
      });
    } catch (e) {
      const diag = await page.evaluate(() => ({
        url: location.href,
        alts: Array.from(document.querySelectorAll('link[rel="alternate"]')).map((el) => el.outerHTML),
        headTail: document.head.innerHTML.slice(-1000),
      }));
      throw new Error(`hreflang missing at ${diag.url}: alts=${JSON.stringify(diag.alts)} headTail=${diag.headTail}`, { cause: e });
    }

    // 6c. Deep SEO / AEO / GEO / WebMCP Audit on Homepage
    const aeoAudit = await page.evaluate(() => {
      const headJsonScripts = Array.from(document.querySelectorAll('head script[type="application/ld+json"]'));
      const bodyJsonScripts = Array.from(document.querySelectorAll('body script[type="application/ld+json"]'));
      const parsedHead = headJsonScripts[0] ? JSON.parse(headJsonScripts[0].textContent || "{}") : {};
      const graph = Array.isArray(parsedHead["@graph"]) ? parsedHead["@graph"] : [];
      const types = graph.flatMap((n) => (Array.isArray(n["@type"]) ? n["@type"] : [n["@type"]]));
      const webPage = graph.find((n) => n["@type"] === "WebPage") || {};
      const faqNode = graph.find((n) => n["@type"] === "FAQPage") || {};
      const faqSchemaAnswers = Array.isArray(faqNode.mainEntity)
        ? faqNode.mainEntity.map((q) => String(q.acceptedAnswer?.text || "").trim())
        : [];
      const visibleFaqAnswers = Array.from(document.querySelectorAll("#faq .speakable-answer")).map((p) =>
        p.textContent.trim()
      );
      const headings = Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6"));
      const headingsWithoutId = headings.filter((h) => !h.id).map((h) => h.textContent.trim());
      const emptyLinks = Array.from(document.querySelectorAll("a")).filter(
        (a) => !a.textContent.trim() && !a.getAttribute("aria-label") && !a.getAttribute("title")
      );
      const tabNegCount = document.querySelectorAll('[tabindex="-1"]').length;
      const imgsWithoutDim = Array.from(document.querySelectorAll("img"))
        .filter((img) => !img.getAttribute("width") || !img.getAttribute("height"))
        .map((img) => img.getAttribute("src"));
      const contactForm = document.getElementById("contact-enquiry-form");
      const phoneInput = document.getElementById("lead-phone");
      return {
        headJsonScriptsCount: headJsonScripts.length,
        bodyJsonScriptsCount: bodyJsonScripts.length,
        types,
        webPageHasName: Boolean(webPage.name),
        webPageHasDateModified: Boolean(webPage.dateModified),
        faqSchemaHasDescription: Boolean(faqNode.description),
        faqParityMatches:
          faqSchemaAnswers.length >= 9 &&
          JSON.stringify(faqSchemaAnswers) === JSON.stringify(visibleFaqAnswers),
        hasBrandTable: Boolean(document.querySelector("#brand-comparison-table tbody tr")),
        hasHowToList: document.querySelectorAll("#how-to-get-a-quote-steps li").length >= 4,
        hasByline:
          document.body.innerText.includes("Reviewed by Amit Gadgil") &&
          Boolean(document.querySelector('a[rel="author"]')),
        hasLastUpdatedTime: Boolean(document.querySelector("#faq time[datetime]")),
        hasSitemapLink: Boolean(document.querySelector('head link[rel="sitemap"][href="/sitemap.xml"]')),
        hasRssLink: Boolean(
          document.querySelector('head link[rel="alternate"][type="application/rss+xml"][href$="/feed.xml"]')
        ),
        hasHreflangEnIn: Boolean(document.querySelector('head link[rel="alternate"][hreflang="en-IN"]')),
        hasHreflangDefault: Boolean(document.querySelector('head link[rel="alternate"][hreflang="x-default"]')),
        headingsWithoutId,
        emptyLinksCount: emptyLinks.length,
        tabNegCount,
        imgsWithoutDim,
        missingAltCount: Array.from(document.querySelectorAll("img")).filter(
          (img) => !(img.getAttribute("alt") || "").trim()
        ).length,
        formHasToolname: contactForm?.getAttribute("toolname") === "submitEnquiry",
        phoneTypeTel: phoneInput?.getAttribute("type") === "tel",
        phoneNameSet: phoneInput?.getAttribute("name") === "phone",
        faqDirectAnswersValid: Array.from(document.querySelectorAll("#faq article")).every((art) => {
          const h3 = art.querySelector("h3");
          const next = h3?.nextElementSibling;
          const words = (next?.textContent || "").trim().split(/\s+/).filter(Boolean).length;
          return next?.tagName === "P" && words >= 40 && words <= 60;
        }),
        allFaqTablesClosed: document.querySelectorAll("#faq details[open]").length === 0,
      };
    });

    assert.equal(aeoAudit.headJsonScriptsCount, 1, "Homepage must emit exactly 1 JSON-LD script inside <head>");
    assert.equal(aeoAudit.bodyJsonScriptsCount, 0, "Homepage must emit 0 JSON-LD scripts in <body>");
    for (const reqType of [
      "WebSite",
      "WebPage",
      "BreadcrumbList",
      "Organization",
      "ComputerStore",
      "LocalBusiness",
      "Person",
      "FAQPage",
      "HowTo",
    ]) {
      assert.ok(aeoAudit.types.includes(reqType), `@graph must contain ${reqType}`);
    }
    assert.equal(aeoAudit.webPageHasName, true, "WebPage schema must have name");
    assert.equal(aeoAudit.webPageHasDateModified, true, "WebPage schema must have dateModified");
    assert.equal(aeoAudit.faqSchemaHasDescription, true, "FAQPage schema must have description");
    assert.equal(aeoAudit.faqParityMatches, true, "FAQPage schema answers must match visible FAQ answers word for word");
    assert.equal(aeoAudit.hasBrandTable, true, "Q5 must include visible brand comparison table");
    assert.equal(aeoAudit.hasHowToList, true, "How to Get a Quote must render visible <ol> steps");
    assert.equal(aeoAudit.hasByline, true, "Author and Reviewed by Amit Gadgil byline required in FAQ");
    assert.equal(aeoAudit.hasLastUpdatedTime, true, "Last updated <time datetime> element required");
    assert.equal(aeoAudit.hasSitemapLink, true, "Head must include <link rel='sitemap'>");
    assert.equal(aeoAudit.hasRssLink, true, "Head must include RSS <link rel='alternate'>");
    assert.equal(aeoAudit.hasHreflangEnIn, true, "Head must include hreflang='en-IN'");
    assert.equal(aeoAudit.hasHreflangDefault, true, "Head must include hreflang='x-default'");
    assert.deepEqual(aeoAudit.headingsWithoutId, [], "Every heading on homepage must have an id");
    assert.equal(aeoAudit.emptyLinksCount, 0, "Zero empty links allowed on homepage");
    assert.equal(aeoAudit.tabNegCount, 0, "Zero tabindex='-1' elements allowed on homepage");
    assert.deepEqual(aeoAudit.imgsWithoutDim, [], "Every <img> on homepage must include width and height attributes");
    assert.equal(aeoAudit.missingAltCount, 0, "Every <img> on homepage must have non-empty alt text");
    assert.equal(aeoAudit.formHasToolname, true, "Contact form must declare WebMCP toolname='submitEnquiry'");
    assert.equal(aeoAudit.phoneTypeTel, true, "Phone input must have type='tel'");
    assert.equal(aeoAudit.phoneNameSet, true, "Phone input must have name='phone'");
    assert.equal(aeoAudit.faqDirectAnswersValid, true, "Every FAQ h3 must be immediately followed by a 40-60 word <p> answer");
    assert.equal(aeoAudit.allFaqTablesClosed, true, "Brand comparison table details must start closed on initial render");

    // 7. Interactive Cookie Consent, Zod Client Validation & DPDP Lead Form
    await page.locator("#cookie-consent-banner").waitFor({ state: "visible" });
    await page.locator("#cookie-consent-banner").getByRole("button", { name: /Preferences/i }).click();
    await page.locator("#cookie-analytics-toggle").check();
    await page.locator("#cookie-consent-banner").getByRole("button", { name: /Save Preferences/i }).click();
    await page.locator("#cookie-consent-banner").waitFor({ state: "hidden" });
    const storedConsent = await page.evaluate(() => localStorage.getItem("shree_cookie_consent_v1"));
    assert.ok(storedConsent && JSON.parse(storedConsent).analytics === true, "Cookie consent must persist analytics preference");

    // Client-side Zod validation check on Contact Form (inline error on empty submit)
    await page.locator("#contact-enquiry-form").getByRole("button", { name: /Submit Inquiry/i }).click();
    await page.locator("#lead-name-err").waitFor({ state: "visible" });

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole("button", { name: /Flip card to view QR code/i }).click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /Flip card back to contact details/i }).click();

    if (consoleErrors.length > 0) {
      throw new Error(`Console errors before interactive checks: ${consoleErrors.join(" | ")}`);
    }

    await page.fill("#brand-search-input", "AVG");
    try {
      await page.waitForFunction(
        () => document.querySelectorAll("#brands-grid article").length === 1,
        { timeout: 3000 }
      );
    } catch {
      const showingText = await page.locator("#brands").innerText();
      throw new Error(
        `Brand filter failed (${await page.locator("#brands-grid article").count()} cards). Console: ${consoleErrors.join("; ")}. Brands summary: ${showingText.slice(0, 350)}`
      );
    }
    await page.getByRole("button", { name: /Clear brand search/i }).click();
    await page.waitForFunction(
      () => document.querySelectorAll("#brands-grid article").length === 12,
      { timeout: 3000 }
    );

    // Gallery lightbox check (first photo card after 6 category filter buttons)
    await page.locator("#gallery button").nth(6).click();
    await page.getByRole("dialog").waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Quick Quote Finder -> wait >2.2s (human-time anti-bot gate) + accept DPDP consent
    await page.getByRole("button", { name: /Pre-fill Inquiry Form/i }).click();
    await page.fill("#qf-name", "E2E Verification Buyer");
    await page.fill("#qf-phone", "+91 9823012345");
    await page.fill("#qf-email", "rohan@kolhapur.in");
    await page.fill("#qf-notes", "Checking encrypted quote submission in Kolhapur.");
    await page.locator('#quote-finder input[type="checkbox"]').check();
    await page.waitForTimeout(2300);
    const [leadResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/leads") && r.request().method() === "POST"),
      page.getByRole("button", { name: /Save Inquiry & Open WhatsApp/i }).click(),
    ]);
    assert.equal(
      leadResp.status(),
      201,
      `Lead API should return 201 (got ${leadResp.status()}: ${await leadResp.text()})`
    );

    // 8. Non-Public Portal Entry (Zero-Redirect 401) -> Login -> MFA + Recovery Codes -> Feature Screens -> Masked Reveal -> Audit Logs
    const unauthEntryRes = await page.request.get(`${BASE}${ADMIN_PATH}`, { maxRedirects: 0 });
    assert.equal(
      unauthEntryRes.status(),
      401,
      `Logged-out request to ${ADMIN_PATH} must return HTTP 401 directly (got ${unauthEntryRes.status()})`
    );
    assert.equal(
      Boolean(unauthEntryRes.headers()["location"]),
      false,
      "Logged-out admin entry must have zero HTTP redirects"
    );
    const entryHeaders = unauthEntryRes.headers();
    assert.ok(
      (entryHeaders["x-robots-tag"] || "").includes("noindex") &&
        (entryHeaders["x-robots-tag"] || "").includes("nofollow"),
      "Admin entry response must include X-Robots-Tag: noindex, nofollow"
    );
    assert.equal(
      entryHeaders["referrer-policy"],
      "no-referrer",
      "Admin entry must set Referrer-Policy: no-referrer"
    );
    assert.equal(
      (await unauthEntryRes.text()).includes("Live Site Status"),
      false,
      "Logged-out 401 response must never leak dashboard content"
    );

    const loginResp = await page.goto(`${BASE}${ADMIN_PATH}/login`, { waitUntil: "networkidle" });
    assert.equal(
      loginResp?.status(),
      200,
      `Portal login page should return 200 (got ${loginResp?.status()}, url=${page.url()}, body=${(await page.content()).slice(0, 400)})`
    );

    // Run axe-core WCAG 2.2 AA on unauthenticated login screen before signing in
    await page.addScriptTag({ content: AxeBuilder.source });
    const loginAxe = await page.evaluate(async () => {
      // @ts-ignore
      return await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
      });
    });
    const loginCritical = loginAxe.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious"
    );
    assert.equal(
      loginCritical.length,
      0,
      `WCAG violations on ${ADMIN_PATH}/login: ${JSON.stringify(loginCritical.map((v) => v.id))}`
    );

    await page.fill("#admin-email", process.env.ADMIN_SEED_EMAIL || "shreeenterprise1010@gmail.com");
    await page.fill("#admin-password", process.env.ADMIN_SEED_PASSWORD || "Shree@Kolhapur2026!");
    await page.getByRole("button", { name: /Sign In/i }).click();

    await page.waitForURL(`**${ADMIN_PATH}/mfa-setup`, { timeout: 10_000 });
    const totpSecret = (await page.locator("code").first().innerText()).trim();
    assert.ok(totpSecret.length >= 16, "TOTP setup must display Base32 secret");

    const code = computeTotpCode(totpSecret);
    await page.fill("#mfa-verify-code", code);
    await page.getByRole("button", { name: /Confirm & Activate 2FA/i }).click();

    // Verify 8 one-time recovery codes step and advance into Dashboard
    const continueBtn = page.getByRole("button", {
      name: /I Have Saved My Recovery Codes/i,
    });
    await continueBtn.waitFor({ state: "visible", timeout: 10_000 });
    await continueBtn.click();
    await page.waitForURL(`**${ADMIN_PATH}`, { timeout: 10_000 });

    // Confirm Dashboard renders cleanly without heavy public bundle scripts or demo/placeholder wording
    const dashHtml = await page.content();
    assert.ok(dashHtml.includes("Live Site Status"), "Dashboard must display Live Site Status panel");
    assert.equal(
      dashHtml.includes("lenis") || dashHtml.includes("gsap"),
      false,
      "Admin bundle must remain isolated from Lenis/GSAP smooth scroll scripts"
    );
    const adminScriptCount = await page.locator("script[src]").count();
    console.log(`Admin dashboard external script count: ${adminScriptCount}`);

    // Verify Trust Badges, Hero Media, Shop Card, Catalog, Gallery, FAQs, Guide + zero demo/placeholder/TODO + axe-core
    const adminRoutesToAudit = [
      "",
      "/hero-media",
      "/shop-card",
      "/trust-badges",
      "/catalog",
      "/gallery",
      "/faqs",
      "/leads",
      "/settings",
      "/guide",
    ];

    for (const subRoute of adminRoutesToAudit) {
      const routeUrl = `${BASE}${ADMIN_PATH}${subRoute}`;
      const routeResp = await page.goto(routeUrl, { waitUntil: "networkidle" });
      assert.equal(routeResp?.status(), 200, `${routeUrl} must return HTTP 200 when Owner is signed in`);
      const visibleText = await page.evaluate(() => document.body.innerText);
      assert.equal(
        /\b(demo|placeholder|todo)\b/i.test(visibleText),
        false,
        `Forbidden demo/placeholder/TODO text appeared on ${routeUrl}`
      );

      await page.waitForTimeout(250);
      await page.addScriptTag({ content: AxeBuilder.source });
      const adminAxe = await page.evaluate(async () => {
        // @ts-ignore
        return await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
        });
      });
      const adminViolations = adminAxe.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );
      assert.equal(
        adminViolations.length,
        0,
        `WCAG violations on ${routeUrl}: ${JSON.stringify(
          adminViolations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
          })),
          null,
          2
        )}`
      );
    }

    // Check mobile viewport (375px) on Admin Dashboard and Inquiries for zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    for (const mobileRoute of ["", "/leads"]) {
      await page.goto(`${BASE}${ADMIN_PATH}${mobileRoute}`, { waitUntil: "networkidle" });
      const overflowPx = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      assert.ok(
        overflowPx <= 1,
        `Mobile overflow detected on admin route ${mobileRoute || "/"}: ${overflowPx}px`
      );
    }
    await page.setViewportSize({ width: 1280, height: 800 });

    // Check Trust Badges portal page content
    await page.goto(`${BASE}${ADMIN_PATH}/trust-badges`, { waitUntil: "networkidle" });
    assert.ok((await page.content()).includes("AVG Authorized Reseller"));

    // Verify Masked PII & Audited Reveal in Leads
    await page.goto(`${BASE}${ADMIN_PATH}/leads`, { waitUntil: "networkidle" });
    const leadsPageText = await page.evaluate(() => document.body.innerText);
    assert.ok(leadsPageText.includes("E2E Verification Buyer"), "Saved lead must appear in Portal Leads");
    assert.ok(leadsPageText.includes("+91 ******2345"), "Lead list MUST mask phone numbers by default");
    assert.ok(!leadsPageText.includes("9823012345"), "Unrevealed phone must NOT appear in plaintext");

    await page.getByRole("button", { name: /Reveal Contact/i }).first().click();
    await page.waitForTimeout(500);
    const revealedText = await page.evaluate(() => document.body.innerText);
    assert.ok(revealedText.includes("9823012345"), "Owner reveal must decrypt phone number");

    // Verify reveal_pii audit log entry on Settings -> Audit Logs tab
    await page.goto(`${BASE}${ADMIN_PATH}/settings`, { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: /Audit Logs/i }).click();
    await page.waitForTimeout(300);
    const settingsText = await page.evaluate(() => document.body.innerText);
    assert.ok(settingsText.toLowerCase().includes("reveal_pii"), "Audit trail must log PII reveal event");

    // Verify CSRF & Magic Bytes Rejections via browser session context
    const csrfReject = await page.request.post(`${BASE}/api/admin/hero-media`, {
      data: { title: "Missing CSRF Test", desktopUrl: "/assets/demo/demo-store-exterior.webp" },
    });
    assert.equal(csrfReject.status(), 403, "Mutation without X-CSRF-Token must return 403");

    const cookies = await page.context().cookies();
    const csrfCookie = cookies.find((c) => c.name === "shree_admin_csrf")?.value || "";
    assert.ok(csrfCookie.length >= 16, "CSRF cookie must exist after MFA login");

    const badUpload = await page.request.post(`${BASE}/api/admin/media/upload`, {
      headers: { "X-CSRF-Token": csrfCookie },
      multipart: {
        file: {
          name: "fake.png",
          mimeType: "image/png",
          buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"),
        },
      },
    });
    assert.equal(badUpload.status(), 400, "Disguised SVG upload must fail magic-byte check with 400");

    // Verify valid product image upload -> Catalog creation -> Public Homepage, Category & Brand display
    const samplePngBuffer = fs.readFileSync(
      path.join(process.cwd(), "public", "assets", "icons", "icon-192.png")
    );
    const goodUploadRes = await page.request.post(`${BASE}/api/admin/media/upload`, {
      headers: { "X-CSRF-Token": csrfCookie },
      multipart: {
        file: {
          name: "laptop-e2e.png",
          mimeType: "image/png",
          buffer: samplePngBuffer,
        },
      },
    });
    assert.equal(goodUploadRes.status(), 200, "Valid PNG upload must succeed with HTTP 200");
    const goodUploadJson = await goodUploadRes.json();
    assert.ok(
      typeof goodUploadJson.desktopUrl === "string" &&
        goodUploadJson.desktopUrl.includes("/api/media/signed/"),
      "Uploaded product media must return signed URL"
    );

    const createProdRes = await page.request.post(`${BASE}/api/admin/catalog`, {
      headers: { "X-CSRF-Token": csrfCookie },
      data: {
        type: "product",
        data: {
          name: "Dell Inspiron E2E Laptop",
          brandSlug: "dell",
          categoryId: "computers",
          shortDescription: "Uploaded Dell laptop model for E2E verification.",
          pricingMode: "fixed",
          priceInr: 50000,
          stockStatus: "in_stock",
          imageUrl: goodUploadJson.desktopUrl,
          altText: "Dell Inspiron E2E laptop photo",
          isFeatured: true,
          isActive: true,
        },
      },
    });
    assert.equal(createProdRes.status(), 201, "Creating product with uploaded image must return 201");
    const createdProd = (await createProdRes.json()).product;

    for (const checkPath of ["/", "/computers-laptops-kolhapur", "/brands/dell"]) {
      await page.goto(`${BASE}${checkPath}`, { waitUntil: "networkidle" });
      const productImgOk = await page.evaluate(async (expectedSrcPart) => {
        const imgs = Array.from(document.querySelectorAll("img"));
        const target = imgs.find((i) => (i.getAttribute("src") || "").includes("/api/media/signed/"));
        if (!target) return { found: false, ok: false, srcCount: imgs.length, part: expectedSrcPart };
        target.scrollIntoView({ behavior: "instant", block: "center" });
        if (!target.complete || target.naturalWidth === 0) {
          await new Promise((r) => {
            target.onload = r;
            target.onerror = r;
            setTimeout(r, 4000);
          });
        }
        return {
          found: true,
          ok: target.complete && target.naturalWidth > 0,
          naturalWidth: target.naturalWidth,
        };
      }, goodUploadJson.desktopUrl);
      assert.equal(
        productImgOk.found && productImgOk.ok,
        true,
        `Uploaded product image must render on ${checkPath}: ${JSON.stringify(productImgOk)}`
      );
    }

    await page.request.delete(
      `${BASE}/api/admin/catalog?id=${encodeURIComponent(createdProd.id)}&permanent=true`,
      { headers: { "X-CSRF-Token": csrfCookie } }
    );

    // Verify CSV export works for authenticated Owner
    const csvRes = await page.request.get(`${BASE}/api/admin/leads/export`);
    assert.equal(csvRes.status(), 200, "Owner CSV export should return 200");
    assert.ok((await csvRes.text()).includes("E2E Verification Buyer"));

    // Clean up test lead with CSRF header
    const leadsRes = await page.request.get(`${BASE}/api/admin/leads`);
    const leadsJson = await leadsRes.json();
    const testLead = (leadsJson.leads || []).find((l) => l.name === "E2E Verification Buyer");
    if (testLead) {
      await page.request.delete(`${BASE}/api/admin/leads?id=${encodeURIComponent(testLead.id)}`, {
        headers: { "X-CSRF-Token": csrfCookie },
      });
    }

    // 9. Accessibility Audit (axe-core WCAG 2.2 AA across core public routes)
    for (const a11yRoute of ["/", "/about", "/contact", "/privacy", "/terms", "/computers-laptops-kolhapur"]) {
      await page.goto(`${BASE}${a11yRoute}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(500);
      await page.addScriptTag({ content: AxeBuilder.source });
      const axeResults = await page.evaluate(async () => {
        // @ts-ignore
        return await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
        });
      });
      const criticalViolations = axeResults.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );
      assert.equal(
        criticalViolations.length,
        0,
        `WCAG violations on ${a11yRoute}: ${JSON.stringify(
          criticalViolations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => ({ target: n.target, html: n.html, summary: n.failureSummary })),
          })),
          null,
          2
        )}`
      );
    }

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);
    console.log("ALL E2E, SECURITY, MFA, MASKING, SECTION-2 & ACCESSIBILITY CHECKS PASSED!");
  } finally {
    if (browser) await browser.close();
    server.kill("SIGTERM");
    fs.rmSync(path.join(process.cwd(), "data"), { recursive: true, force: true });
    fs.rmSync(path.join(process.cwd(), "private_uploads"), { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("E2E verification failed:", err);
  process.exit(1);
});
