import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");

function loadDotEnv() {
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>~])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

function minifyHtml(html) {
  return html
    .replace(/<!--(?!\s*\[if)[\s\S]*?-->/g, "")
    .replace(/>\s+</g, "> <")
    .trim();
}

function escapeHtmlAttr(value) {
  return String(value).replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      default: return ch;
    }
  });
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function copyTree(srcDir, distDir, transforms) {
  ensureDir(distDir);
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const distPath = path.join(distDir, entry.name);
    if (entry.isDirectory()) {
      copyTree(srcPath, distPath, transforms);
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if (ext === ".html") {
      let html = fs.readFileSync(srcPath, "utf8");
      html = html
        .replaceAll("__SITE_URL__", escapeHtmlAttr(transforms.siteUrl))
        .replaceAll("__WEB3FORMS_KEY__", escapeHtmlAttr(transforms.web3Key));

      // Consolidate 3-4 render-blocking stylesheet links into single minified bundle
      if (entry.name === "index.html") {
        html = html.replace(
          /<link rel="stylesheet" href="\.\/styles\/tokens\.css" \/>\s*<link rel="stylesheet" href="\.\/styles\/base\.css" \/>\s*<link rel="stylesheet" href="\.\/styles\/components\.css" \/>/,
          '<link rel="stylesheet" href="./styles/app.min.css" />'
        );
      } else {
        html = html.replace(
          /<link rel="stylesheet" href="\.\/styles\/tokens\.css" \/>\s*<link rel="stylesheet" href="\.\/styles\/base\.css" \/>\s*<link rel="stylesheet" href="\.\/styles\/components\.css" \/>\s*<link rel="stylesheet" href="\.\/styles\/legal\.css" \/>/,
          '<link rel="stylesheet" href="./styles/legal.min.css" />'
        );
      }
      fs.writeFileSync(distPath, minifyHtml(html), "utf8");
    } else if (ext === ".css") {
      const css = fs.readFileSync(srcPath, "utf8");
      fs.writeFileSync(distPath, minifyCss(css), "utf8");
    } else {
      fs.copyFileSync(srcPath, distPath);
    }
  }
}

function buildCssBundles() {
  const stylesSrc = path.join(SRC, "styles");
  const stylesDist = path.join(DIST, "styles");
  ensureDir(stylesDist);

  const coreCss = ["tokens.css", "base.css", "components.css"]
    .map((f) => fs.readFileSync(path.join(stylesSrc, f), "utf8"))
    .join("\n");
  fs.writeFileSync(path.join(stylesDist, "app.min.css"), minifyCss(coreCss), "utf8");

  const legalCss = coreCss + "\n" + fs.readFileSync(path.join(stylesSrc, "legal.css"), "utf8");
  fs.writeFileSync(path.join(stylesDist, "legal.min.css"), minifyCss(legalCss), "utf8");
}

async function generateQrAssets(siteUrl) {
  const vCardText = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "N:Gadgil;Amit;;;",
    "FN:Amit Gadgil - Shree Enterprises",
    "ORG:Shree Enterprises",
    "TITLE:Business Head",
    "TEL;TYPE=WORK,VOICE:+918446081010",
    "TEL;TYPE=CELL,WHATSAPP:+917875359705",
    "EMAIL;TYPE=INTERNET:shreeenterprise1010@gmail.com",
    "ADR;TYPE=WORK:;;3rd Lane, Near VIP Bag Showroom, Rajarampuri;Kolhapur;Maharashtra;416008;India",
    `URL:${siteUrl}`,
    "NOTE:Deals with all type of computers, hardwares & softwares.",
    "END:VCARD",
  ].join("\r\n");

  const qrPayloads = {
    "qr-vcard.svg": vCardText,
    "qr-whatsapp.svg": "https://wa.me/917875359705?text=Hello%20Shree%20Enterprises",
    "qr-website.svg": siteUrl,
    "qr-card.svg": "SHREE ENTERPRISES",
  };

  for (const dir of [path.join(SRC, "assets", "qr"), path.join(DIST, "assets", "qr")]) {
    ensureDir(dir);
    for (const [filename, payload] of Object.entries(qrPayloads)) {
      const svg = await QRCode.toString(payload, {
        type: "svg",
        errorCorrectionLevel: "M",
        margin: 1,
        color: { dark: "#141414", light: "#FFFFFF" },
      });
      fs.writeFileSync(path.join(dir, filename), svg, "utf8");
    }
  }

  for (const dir of [path.join(SRC, "assets"), path.join(DIST, "assets")]) {
    ensureDir(dir);
    fs.writeFileSync(
      path.join(dir, "shree-enterprises-amit-gadgil.vcf"),
      `${vCardText}\r\n`,
      "utf8"
    );
  }
}

function writeSeoAndHostingFiles(siteUrl, enableCname) {
  const today = new Date().toISOString().slice(0, 10);

  const robots = [
    "User-agent: *",
    "Allow: /",
    "",
    `Sitemap: ${siteUrl}/sitemap.xml`,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(DIST, "robots.txt"), robots, "utf8");

  const urls = [
    { loc: `${siteUrl}/`, priority: "1.0", changefreq: "monthly" },
    { loc: `${siteUrl}/privacy.html`, priority: "0.3", changefreq: "yearly" },
    { loc: `${siteUrl}/terms.html`, priority: "0.3", changefreq: "yearly" },
  ];

  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        `  <url><loc>${u.loc}</loc><lastmod>${today}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
    ),
    "</urlset>",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(DIST, "sitemap.xml"), sitemap, "utf8");

  const headersFile = [
    "/*",
    "  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://api.web3forms.com; frame-src https://maps.google.com https://www.google.com; object-src 'none'; base-uri 'self'; form-action 'self' https://api.web3forms.com; frame-ancestors 'none'; upgrade-insecure-requests",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: DENY",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload",
    "  Cross-Origin-Opener-Policy: same-origin",
    "  Cross-Origin-Resource-Policy: same-origin",
    "",
    "/*.html",
    "  Cache-Control: public, max-age=0, must-revalidate",
    "",
    "/assets/*",
    "  Cache-Control: public, max-age=604800, stale-while-revalidate=86400",
    "",
    "/styles/*",
    "  Cache-Control: public, max-age=604800, stale-while-revalidate=86400",
    "",
    "/scripts/*",
    "  Cache-Control: public, max-age=604800, stale-while-revalidate=86400",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(DIST, "_headers"), headersFile, "utf8");

  if (enableCname) {
    try {
      const host = new URL(siteUrl).hostname;
      if (host && host !== "localhost" && host !== "127.0.0.1") {
        fs.writeFileSync(path.join(DIST, "CNAME"), `${host}\n`, "utf8");
      }
    } catch {
      // Ignore malformed custom URL
    }
  }
}

async function main() {
  loadDotEnv();
  const rawUrl = (process.env.SITE_URL || "https://www.shreeenterpriseskop.com").replace(/\/+$/, "");
  const web3Key = (process.env.PUBLIC_WEB3FORMS_KEY || "").trim();
  const enableCname = (process.env.ENABLE_CNAME || "true").toLowerCase() === "true";

  fs.rmSync(DIST, { recursive: true, force: true });
  await generateQrAssets(rawUrl);
  copyTree(SRC, DIST, { siteUrl: rawUrl, web3Key });
  buildCssBundles();
  writeSeoAndHostingFiles(rawUrl, enableCname);

  console.log(`Built production bundle in dist/ for ${rawUrl}`);
}

main().catch((err) => {
  console.error("Build failed:", err);
  process.exit(1);
});

