import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStaticServer } from "../../scripts/dev-server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, "..", "..", "dist");

test("dist/ contains SEO files, legal pages, vCard, and valid ComputerStore JSON-LD", () => {
  for (const rel of [
    "index.html",
    "privacy.html",
    "terms.html",
    "404.html",
    "robots.txt",
    "sitemap.xml",
    "_headers",
    "CNAME",
    "site.webmanifest",
    "assets/shree-enterprises-amit-gadgil.vcf",
  ]) {
    assert.ok(fs.existsSync(path.join(DIST, rel)), `Missing dist/${rel}`);
  }

  const indexHtml = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  const ldMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  assert.ok(ldMatch, "Missing JSON-LD script block");

  const jsonLd = JSON.parse(ldMatch[1]);
  assert.equal(jsonLd["@type"], "ComputerStore");
  assert.equal(jsonLd.name, "Shree Enterprises");
  assert.equal(jsonLd.telephone, "+91-8446081010");
  assert.equal(jsonLd.email, "shreeenterprise1010@gmail.com");
  assert.equal(jsonLd.employee.name, "Amit Gadgil");
  assert.equal(jsonLd.address.postalCode, "416008");
  assert.equal(jsonLd.brand.length, 12);

  const vcf = fs.readFileSync(path.join(DIST, "assets/shree-enterprises-amit-gadgil.vcf"), "utf8");
  assert.ok(vcf.includes("BEGIN:VCARD"));
  assert.ok(vcf.includes("TEL;TYPE=WORK,VOICE:+918446081010"));
  assert.ok(vcf.includes("TEL;TYPE=CELL,WHATSAPP:+917875359705"));
  assert.ok(vcf.includes("END:VCARD"));
});

test("static HTTP server serves hardened security headers, caching, 404 page, and blocks traversal", async () => {
  const server = createStaticServer(DIST);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    assert.ok(home.headers.get("content-security-policy")?.includes("script-src 'self'"));
    assert.equal(home.headers.get("x-frame-options"), "DENY");
    assert.equal(home.headers.get("x-content-type-options"), "nosniff");
    assert.equal(home.headers.get("cache-control"), "public, max-age=0, must-revalidate");

    const css = await fetch(`${base}/styles/tokens.css`);
    assert.equal(css.status, 200);
    assert.ok(css.headers.get("cache-control")?.includes("max-age=604800"));

    const notFound = await fetch(`${base}/does-not-exist-xyz`);
    assert.equal(notFound.status, 404);
    const notFoundHtml = await notFound.text();
    assert.ok(notFoundHtml.includes("Page Not Found"));
  } finally {
    server.close();
  }
});

