import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");

const failures = [];

function walkFiles(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.includes(path.extname(entry.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

// 1. Scan JS files for unsafe DOM sinks or dynamic eval
for (const file of walkFiles(path.join(SRC, "scripts"), [".js", ".mjs"])) {
  const text = fs.readFileSync(file, "utf8");
  const unsafePatterns = [
    { re: /\binnerHTML\s*=/g, label: "innerHTML assignment" },
    { re: /\bouterHTML\s*=/g, label: "outerHTML assignment" },
    { re: /\bdocument\.write\s*\(/g, label: "document.write()" },
    { re: /\beval\s*\(/g, label: "eval()" },
    { re: /\bnew\s+Function\s*\(/g, label: "new Function()" },
  ];
  for (const { re, label } of unsafePatterns) {
    if (re.test(text)) {
      failures.push(`${path.relative(ROOT, file)} uses unsafe pattern: ${label}`);
    }
  }
}

// 2. Scan HTML files for security hygiene
for (const file of walkFiles(DIST, [".html"])) {
  const html = fs.readFileSync(file, "utf8");
  if (!/Content-Security-Policy/i.test(html)) {
    failures.push(`${path.relative(ROOT, file)} missing Content-Security-Policy meta tag`);
  }
  if (/<script[^>]+src=["']https?:\/\//i.test(html)) {
    failures.push(`${path.relative(ROOT, file)} loads external third-party script`);
  }
  if (/\son[a-z]+\s*=/i.test(html)) {
    failures.push(`${path.relative(ROOT, file)} contains inline event handler attribute`);
  }
  if (/\sstyle\s*=/i.test(html)) {
    failures.push(`${path.relative(ROOT, file)} contains inline style attribute (violates strict style-src 'self')`);
  }
  // Every target="_blank" must include rel="noopener noreferrer"
  const blankAnchors = html.match(/<a\b[^>]*target=["']_blank["'][^>]*>/gi) || [];
  for (const tag of blankAnchors) {
    if (!/rel=["'][^"']*noopener[^"']*noreferrer/i.test(tag)) {
      failures.push(`${path.relative(ROOT, file)} has target="_blank" without rel="noopener noreferrer": ${tag}`);
    }
  }
  // Unresolved build tokens check
  if (/__SITE_URL__|__WEB3FORMS_KEY__/.test(html)) {
    failures.push(`${path.relative(ROOT, file)} contains unresolved build placeholder token`);
  }
}

// 3. Scan for accidental committed secrets
for (const file of walkFiles(SRC, [".js", ".html", ".json", ".css"])) {
  const text = fs.readFileSync(file, "utf8");
  const secretPatterns = [
    /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
    /(?:sk_live|pk_live|ghp_|AIzaSy)[A-Za-z0-9_-]{12,}/,
  ];
  for (const re of secretPatterns) {
    if (re.test(text)) {
      failures.push(`${path.relative(ROOT, file)} matched potential hardcoded credential pattern`);
    }
  }
}

// 4. Verify platform security header configs exist
for (const requiredFile of ["netlify.toml", "vercel.json", "dist/_headers"]) {
  const full = path.join(ROOT, requiredFile);
  if (!fs.existsSync(full)) {
    failures.push(`Missing security header configuration: ${requiredFile}`);
  } else {
    const content = fs.readFileSync(full, "utf8");
    if (!content.includes("X-Frame-Options") || !content.includes("Content-Security-Policy")) {
      failures.push(`${requiredFile} missing required CSP or X-Frame-Options headers`);
    }
  }
}

// 5. Run npm audit
try {
  execSync("npm audit --audit-level=moderate", { cwd: ROOT, stdio: "pipe" });
} catch (err) {
  failures.push(`npm audit reported moderate+ vulnerabilities: ${err.stdout?.toString() || err.message}`);
}

if (failures.length > 0) {
  console.error("SECURITY CHECK FAILED:\n" + failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}

console.log("SECURITY CHECK PASSED: 0 unsafe sinks, 0 secret leaks, hardened CSP/headers, 0 npm vulnerabilities.");
