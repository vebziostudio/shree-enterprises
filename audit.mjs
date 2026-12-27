import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.argv[2] || 'http://localhost:3000';
const isLocal = URL.includes('localhost') || URL.includes('127.0.0.1');
let report = `# Pre-Launch Audit Report (${URL})\n\n`;

try {
  const res = await fetch(URL, { method: 'HEAD' });
  if (!res.ok && res.status >= 500) {
    console.error(`Server returned HTTP ${res.status} at ${URL}`);
  }
} catch {
  console.error(`ERROR: Cannot reach ${URL}. Please start the server first (e.g., "npm run start" or "npm run dev").`);
  process.exit(1);
}

function runCommand(cmd) {
  return execSync(cmd, {
    encoding: 'utf8',
    stdio: 'pipe',
    maxBuffer: 25 * 1024 * 1024,
  });
}

// 1. Gitleaks (Leaked Secrets)
console.log('Running Leaked Secrets (Gitleaks)...');
function findGitleaksCmd() {
  try {
    runCommand('gitleaks version');
    return 'gitleaks';
  } catch {
    const wingetDir = path.join(
      process.env.LOCALAPPDATA || '',
      'Microsoft',
      'WinGet',
      'Packages'
    );
    if (fs.existsSync(wingetDir)) {
      for (const entry of fs.readdirSync(wingetDir)) {
        if (entry.toLowerCase().includes('gitleaks')) {
          const candidate = path.join(wingetDir, entry, 'gitleaks.exe');
          if (fs.existsSync(candidate)) return `"${candidate}"`;
        }
      }
    }
    return null;
  }
}

const gitleaksBin = findGitleaksCmd();
if (!gitleaksBin) {
  report += `## SKIPPED: Leaked Secrets (Gitleaks)\n\`gitleaks\` CLI is not installed. Install on Windows via: \`winget install Gitleaks.Gitleaks\` and restart terminal.\n\n`;
} else {
  try {
    runCommand(`${gitleaksBin} detect --source . -v`);
    report += `## PASS: Leaked Secrets (Gitleaks)\nNo secrets detected in git history/tracked files.\n\n`;
  } catch (err) {
    const msg = String(err.stderr || err.stdout || err.message || '');
    report += `## FAIL: Leaked Secrets (Gitleaks)\n\`\`\`\n${msg.slice(0, 2000)}\n\`\`\`\n\n`;
  }
}

// 2. Dependency Security (npm audit)
console.log('Running Dependency Security (npm audit)...');
try {
  runCommand('npm audit --audit-level=moderate');
  report += `## PASS: Dependency Security (npm audit)\nPassed without moderate/high/critical vulnerabilities.\n\n`;
} catch (err) {
  const details = String(err.stdout || err.stderr || err.message).slice(0, 2000);
  report += `## FAIL: Dependency Security (npm audit)\n\`\`\`\n${details}\n\`\`\`\n\n`;
}

// 3. Unused Code & Dependencies (Knip with pure-JS Depcheck fallback)
console.log('Running Unused Code & Dependencies (Knip / Depcheck)...');
try {
  runCommand('npx -y knip');
  report += `## PASS: Unused Code & Files (Knip)\nNo unused files or exports found.\n\n`;
} catch (err) {
  const details = String(err.stdout || err.stderr || err.message);
  if (
    details.includes('oxc-parser') ||
    details.includes('oxc-resolver') ||
    details.includes('Cannot find native binding') ||
    details.includes('Application Control')
  ) {
    try {
      runCommand('npx -y depcheck --ignores="@tailwindcss/postcss,tailwindcss,@types/react-dom,knip"');
      report += `## PASS: Unused Dependencies (Depcheck)\nNo unused dependencies found (used pure-JS \`depcheck\` fallback because Windows Application Control blocked \`knip\`'s native \`.node\` addon).\n\n`;
    } catch (depErr) {
      const depOut = String(depErr.stdout || depErr.stderr || depErr.message).slice(0, 2000);
      report += `## FAIL: Unused Dependencies (Depcheck)\n\`\`\`\n${depOut}\n\`\`\`\n\n`;
    }
  } else {
    report += `## FAIL: Unused Code & Files (Knip)\n\`\`\`\n${details.slice(0, 2000)}\n\`\`\`\n\n`;
  }
}

// 4. Broken Links (Linkinator)
console.log('Running Broken Links (Linkinator)...');
const skipPatterns = isLocal
  ? '"mailto:,tel:,https://www.shreeenterpriseskop.com"'
  : '"mailto:,tel:"';
try {
  runCommand(`npx -y linkinator ${URL} --recurse --skip ${skipPatterns} --verbosity error`);
  report += `## PASS: Broken Links (Linkinator)\nAll internal links returned HTTP 200.\n\n`;
} catch (err) {
  const details = String(err.stdout || err.stderr || err.message).slice(-2000);
  report += `## FAIL: Broken Links (Linkinator)\n\`\`\`\n${details}\n\`\`\`\n\n`;
}

// 5. Accessibility (Pa11y)
console.log('Running Accessibility (Pa11y)...');
try {
  const out = runCommand(`npx -y pa11y ${URL}`);
  report += `## PASS: Accessibility (Pa11y)\n${out.trim() || 'No issues found!'}\n\n`;
} catch (err) {
  const details = String(err.stdout || err.stderr || err.message).slice(-2000);
  report += `## FAIL: Accessibility (Pa11y)\n\`\`\`\n${details}\n\`\`\`\n\n`;
}

// 6. Load Test (Autocannon)
console.log('Running Load Test (Autocannon)...');
try {
  runCommand(`npx -y autocannon -c 50 -d 5 ${URL}`);
  report += `## PASS: Load Test (Autocannon)\nPassed 50 concurrent connections for 5s without critical errors.\n\n`;
} catch (err) {
  const details = String(err.stdout || err.stderr || err.message).slice(-2000);
  report += `## FAIL: Load Test (Autocannon)\n\`\`\`\n${details}\n\`\`\`\n\n`;
}

// 7. Speed & SEO (Lighthouse)
console.log('Running Speed & SEO (Lighthouse)...');
try {
  const raw = runCommand(
    `npx -y lighthouse ${URL} --only-categories=performance,seo,accessibility --chrome-flags="--headless" --output=json --quiet`
  );
  const data = JSON.parse(raw);
  const perf = Math.round((data.categories?.performance?.score ?? 0) * 100);
  const a11y = Math.round((data.categories?.accessibility?.score ?? 0) * 100);
  const seo = Math.round((data.categories?.seo?.score ?? 0) * 100);
  const fcp = data.audits?.['first-contentful-paint']?.displayValue || 'n/a';
  const lcp = data.audits?.['largest-contentful-paint']?.displayValue || 'n/a';
  const si = data.audits?.['speed-index']?.displayValue || 'n/a';
  const cls = data.audits?.['cumulative-layout-shift']?.displayValue || 'n/a';
  const tbt = data.audits?.['total-blocking-time']?.displayValue || 'n/a';

  const status = perf >= 90 && a11y >= 95 && seo >= 95 ? 'PASS' : 'WARN';
  report += `## ${status}: Speed & SEO (Lighthouse)\n- **Performance:** ${perf}/100 (FCP: ${fcp}, LCP: ${lcp}, Speed Index: ${si}, TBT: ${tbt}, CLS: ${cls})\n- **Accessibility:** ${a11y}/100\n- **SEO:** ${seo}/100\n\n`;
} catch (err) {
  const details = String(err.stderr || err.stdout || err.message).slice(-2000);
  report += `## FAIL: Speed & SEO (Lighthouse)\n\`\`\`\n${details}\n\`\`\`\n\n`;
}

fs.writeFileSync('audit-report.md', report);
console.log('Done! Check audit-report.md');
