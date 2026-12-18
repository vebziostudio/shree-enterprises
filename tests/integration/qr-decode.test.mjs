import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import jsQR from "jsqr";
import { PNG } from "pngjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, "..", "..", "dist");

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
  return null;
}

test("all 4 generated SVG QR codes decode accurately to their expected payloads", async () => {
  const chromePath = findChromeExecutable();
  assert.ok(chromePath, "Chrome/Chromium binary required to render and verify SVG QR codes");

  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });

  const checks = [
    { file: "qr-card.svg", expected: "SHREE ENTERPRISES", exact: true },
    { file: "qr-whatsapp.svg", expected: "https://wa.me/917875359705", exact: false },
    { file: "qr-website.svg", expected: "https://www.shreeenterpriseskop.com", exact: true },
    { file: "qr-vcard.svg", expected: "BEGIN:VCARD", exact: false },
  ];

  try {
    for (const check of checks) {
      const svgContent = fs.readFileSync(path.join(DIST, "assets", "qr", check.file), "utf8");
      await page.setContent(
        `<html><body style="margin:0;background:#fff;display:flex;padding:24px;">${svgContent}</body></html>`
      );
      const svgLocator = page.locator("svg");
      await svgLocator.evaluate((el) => {
        el.setAttribute("width", "320");
        el.setAttribute("height", "320");
      });
      const pngBuffer = await page.screenshot({ type: "png" });
      const png = PNG.sync.read(pngBuffer);
      const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
      assert.ok(decoded, `Failed to decode QR SVG: ${check.file}`);
      if (check.exact) {
        assert.equal(decoded.data, check.expected);
      } else {
        assert.ok(decoded.data.includes(check.expected), `${check.file} decoded "${decoded.data}"`);
      }
    }
  } finally {
    await browser.close();
  }
});

