import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import axe from "axe-core";
import { createStaticServer } from "../../scripts/dev-server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");
const DIST = path.join(ROOT, "dist");

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error("No Chrome/Chromium executable found for Playwright E2E tests.");
}

async function runAxeAudit(page, pageName) {
  await page.addScriptTag({ content: axe.source });
  const results = await page.evaluate(async () => {
    return await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
      // Exclude cross-origin Google Maps iframe internals from axe DOM traversal
      exclude: [["#store-map-iframe"]],
    });
  });

  if (results.violations.length > 0) {
    const details = results.violations
      .map((v) => `${v.id} (${v.impact}): ${v.help} -> ${v.nodes.map((n) => n.target.join(", ")).join(" | ")}`)
      .join("\n");
    throw new Error(`Accessibility violations on ${pageName}:\n${details}`);
  }
  return results.passes.length;
}

async function main() {
  const server = createStaticServer(DIST);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const chromePath = findChromeExecutable();
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    // 1. Desktop E2E + Accessibility + Performance Metrics
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await desktopCtx.newPage();

    // Capture window.open calls during form dispatch
    await page.addInitScript(() => {
      window.__openedUrls = [];
      window.open = (url) => {
        window.__openedUrls.push(String(url));
        return null;
      };
    });

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".brand-card");

    // Collect initial authentic Performance Metrics right after first load
    const perf = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource");
      const paint = performance.getEntriesByType("paint");
      const fcp = paint.find((p) => p.name === "first-contentful-paint")?.startTime || 0;
      return {
        domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
        loadEventMs: Math.round(nav.loadEventEnd),
        fcpMs: Math.round(fcp),
        localTransferBytes:
          resources
            .filter((r) => r.name.startsWith(location.origin))
            .reduce((acc, r) => acc + (r.transferSize || 0), 0) + (nav.transferSize || 0),
        localRequestCount: resources.filter((r) => r.name.startsWith(location.origin)).length + 1,
      };
    });

    // Verify optional Web3Forms button stays hidden when PUBLIC_WEB3FORMS_KEY is unset
    assert.equal(await page.locator("#btn-submit-web3forms").isVisible(), false);

    // Verify core business content
    const bodyText = await page.locator("body").innerText();
    assert.ok(bodyText.includes("Shree Enterprises"));
    assert.ok(bodyText.includes("AMIT GADGIL"));
    assert.ok(bodyText.includes("+91 8446081010"));
    assert.ok(bodyText.includes("+91 7875359705"));
    assert.ok(bodyText.includes("shreeenterprise1010@gmail.com"));
    assert.ok(bodyText.includes("3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur"));

    // Verify all 12 brand cards & loaded logo images
    assert.equal(await page.locator("#brands-grid .brand-card").count(), 12);
    const brokenImages = await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll("img"));
      await Promise.all(
        imgs.map((img) => {
          img.loading = "eager";
          if (img.complete) return Promise.resolve();
          return new Promise((res) => {
            img.addEventListener("load", res, { once: true });
            img.addEventListener("error", res, { once: true });
          });
        })
      );
      return imgs
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.getAttribute("src"));
    });
    assert.deepEqual(brokenImages, [], `Broken images found: ${brokenImages.join(", ")}`);

    // Filter test: Networking -> 2 brands
    await page.click('[data-brand-filter="networking"]');
    assert.equal(await page.locator("#brands-grid .brand-card").count(), 2);
    assert.equal(await page.locator("#brands-count").innerText(), "Showing 2 of 12 partner brands");

    // Search test: reset to all, search antivirus -> AVG
    await page.click('[data-brand-filter="all"]');
    await page.fill("#brand-search", "antivirus");
    assert.equal(await page.locator("#brands-grid .brand-card").count(), 1);
    assert.ok((await page.locator("#brands-grid").innerText()).toLowerCase().includes("authorized reseller"));

    // Empty state test & reset
    await page.fill("#brand-search", "zzzzunknownproduct");
    assert.equal(await page.locator("#brands-grid .brand-card").count(), 0);
    assert.equal(await page.locator("#brands-empty").isVisible(), true);
    await page.click("#reset-brand-filters");
    assert.equal(await page.locator("#brands-grid .brand-card").count(), 12);
    assert.equal(await page.locator("#brands-empty").isVisible(), false);

    // QR switcher tabs + keyboard ArrowRight
    await page.click('[data-qr-mode="whatsapp"]');
    assert.ok((await page.locator("#qr-preview-img").getAttribute("src"))?.includes("qr-whatsapp.svg"));
    await page.locator('[data-qr-mode="whatsapp"]').press("ArrowRight");
    assert.ok((await page.locator("#qr-preview-img").getAttribute("src"))?.includes("qr-website.svg"));
    await page.click('[data-qr-mode="vcard"]');

    // Inquiry Form validation (invalid submit -> errors, then valid submit -> WhatsApp URL)
    await page.click('#inquiry-form button[type="submit"]');
    assert.equal(await page.locator("#inquiry-name").getAttribute("aria-invalid"), "true");
    assert.ok((await page.locator("#error-name").innerText()).length > 5);

    await page.fill("#inquiry-name", "Rohan Patil");
    await page.fill("#inquiry-contact", "+91 9823012345");
    await page.selectOption("#inquiry-category", "Authorized Software");
    await page.selectOption("#inquiry-brand", "AVG");
    await page.fill("#inquiry-message", "Need pricing for 5 AVG antivirus licenses for our Rajarampuri office.");
    await page.click('#inquiry-form button[type="submit"]');

    const openedUrls = await page.evaluate(() => window.__openedUrls);
    assert.equal(openedUrls.length, 1);
    assert.ok(openedUrls[0].startsWith("https://wa.me/917875359705?text="));
    assert.ok(openedUrls[0].includes(encodeURIComponent("Rohan Patil")));
    assert.equal(await page.locator("#inquiry-status").isVisible(), true);

    // Desktop layout overflow check
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    assert.equal(desktopOverflow, false, "Horizontal overflow detected on desktop 1440px");

    // Save desktop screenshot from top of page
    if (process.env.SAVE_SCREENSHOTS_DIR) {
      await page.evaluate(() => window.scrollTo(0, 0));
      fs.mkdirSync(process.env.SAVE_SCREENSHOTS_DIR, { recursive: true });
      await page.screenshot({
        path: path.join(process.env.SAVE_SCREENSHOTS_DIR, "desktop-1440.png"),
        fullPage: true,
      });
    }

    // Accessibility audit on all pages (separate bypassCSP context so strict CSP stays tested above)
    const axeCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, bypassCSP: true });
    const axePage = await axeCtx.newPage();
    await axePage.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    await axePage.waitForSelector(".brand-card");
    const axePassesHome = await runAxeAudit(axePage, "index.html");
    await axePage.goto(`${baseUrl}/privacy.html`, { waitUntil: "domcontentloaded" });
    const axePassesPrivacy = await runAxeAudit(axePage, "privacy.html");
    await axePage.goto(`${baseUrl}/terms.html`, { waitUntil: "domcontentloaded" });
    const axePassesTerms = await runAxeAudit(axePage, "terms.html");
    await axePage.goto(`${baseUrl}/nonexistent-404`, { waitUntil: "domcontentloaded" });
    const axePasses404 = await runAxeAudit(axePage, "404.html");
    await axeCtx.close();

    await desktopCtx.close();

    // 2. Mobile Viewport (390x844) E2E checks
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobileCtx.newPage();
    mPage.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    mPage.on("pageerror", (err) => pageErrors.push(err.message));

    await mPage.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    await mPage.waitForSelector(".brand-card");

    const mobileOverflow = await mPage.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    assert.equal(mobileOverflow, false, "Horizontal overflow detected on mobile 390px");

    assert.equal(await mPage.locator(".mobile-sticky-bar").isVisible(), true);
    await mPage.click("#menu-toggle");
    assert.equal(await mPage.locator("#menu-toggle").getAttribute("aria-expanded"), "true");
    assert.equal(await mPage.locator("#mobile-drawer").isVisible(), true);
    await mPage.keyboard.press("Escape");
    assert.equal(await mPage.locator("#mobile-drawer").isVisible(), false);
    assert.equal(await mPage.locator("#menu-toggle").getAttribute("aria-expanded"), "false");

    if (process.env.SAVE_SCREENSHOTS_DIR) {
      await mPage.screenshot({
        path: path.join(process.env.SAVE_SCREENSHOTS_DIR, "mobile-390.png"),
        fullPage: false,
      });
    }

    await mobileCtx.close();

    // Note: Filter out external Google Maps iframe offline network error if offline,
    // while strictly failing on any own-origin JS/CSP/DOM errors!
    const ownOriginErrors = [...consoleErrors, ...pageErrors].filter(
      (msg) => !msg.includes("maps.google.com") && !msg.includes("ERR_NAME_NOT_RESOLVED")
    );
    assert.deepEqual(ownOriginErrors, [], `Runtime console/page errors: ${ownOriginErrors.join(" | ")}`);

    console.log(
      `E2E & ACCESSIBILITY PASSED: Desktop (1440px) + Mobile (390px) | ` +
      `axe-core WCAG 2.2 AA 0 violations (passes: home=${axePassesHome}, privacy=${axePassesPrivacy}, terms=${axePassesTerms}, 404=${axePasses404}) | ` +
      `Perf: FCP=${perf.fcpMs}ms, DCL=${perf.domContentLoadedMs}ms, localTransfer=${(perf.localTransferBytes / 1024).toFixed(1)}KB (${perf.localRequestCount} requests)`
    );
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
