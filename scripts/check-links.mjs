import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, "..", "dist");

const failures = [];
const htmlFiles = fs.readdirSync(DIST).filter((f) => f.endsWith(".html"));

for (const htmlName of htmlFiles) {
  const htmlPath = path.join(DIST, htmlName);
  const html = fs.readFileSync(htmlPath, "utf8");

  // Check local href / src references
  const attrRegex = /\b(?:href|src)=["']([^"']+)["']/gi;
  let match;
  while ((match = attrRegex.exec(html)) !== null) {
    const target = match[1];
    if (
      target.startsWith("#") ||
      target.startsWith("http://") ||
      target.startsWith("https://") ||
      target.startsWith("tel:") ||
      target.startsWith("mailto:") ||
      target.startsWith("data:")
    ) {
      continue;
    }

    const cleanTarget = target.split(/[?#]/)[0];
    const resolved = path.resolve(DIST, cleanTarget);
    if (!fs.existsSync(resolved)) {
      failures.push(`${htmlName}: broken asset/link reference "${target}" -> ${resolved}`);
    }
  }
}

// Verify all 12 brand SVGs exist
const expectedBrands = [
  "dell", "hp", "logitech", "lenovo", "microsoft", "compaq",
  "d-link", "benq", "creative", "intel", "avg", "cisco-systems",
];
for (const slug of expectedBrands) {
  const brandSvg = path.join(DIST, "assets", "brands", `${slug}.svg`);
  if (!fs.existsSync(brandSvg)) {
    failures.push(`Missing brand SVG: ${brandSvg}`);
  }
}

// Verify QR SVGs and vCard
for (const qr of ["qr-vcard.svg", "qr-whatsapp.svg", "qr-website.svg", "qr-card.svg"]) {
  if (!fs.existsSync(path.join(DIST, "assets", "qr", qr))) {
    failures.push(`Missing QR SVG: ${qr}`);
  }
}

if (!fs.existsSync(path.join(DIST, "assets", "shree-enterprises-amit-gadgil.vcf"))) {
  failures.push("Missing downloadable vCard (.vcf)");
}

if (failures.length > 0) {
  console.error("LINK & ASSET CHECK FAILED:\n" + failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}

console.log(`LINK & ASSET CHECK PASSED: Verified ${htmlFiles.length} HTML pages, 12 brand SVGs, 4 QR SVGs, and vCard.`);

