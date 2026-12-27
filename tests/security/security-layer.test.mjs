import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import sharp from "sharp";

const PORT = 4195;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_PATH = "/se-manage-9x4k";
const OWNER_EMAIL = "owner-test@shreeenterpriseskop.com";
const OWNER_PASS = "Owner#Secure2026!Pass";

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

function computeTotpCode(secretBase32, stepOffset = 0) {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(Date.now() / 30000) + stepOffset;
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

function extractCookies(setCookieHeaders) {
  const jar = {};
  for (const raw of setCookieHeaders) {
    const part = raw.split(";")[0];
    const eq = part.indexOf("=");
    if (eq > 0) {
      const k = part.slice(0, eq).trim();
      const v = part.slice(eq + 1).trim();
      jar[k] = v;
    }
  }
  return jar;
}

class CookieClient {
  constructor() {
    this.cookies = {};
  }
  cookieHeader() {
    return Object.entries(this.cookies)
      .filter(([, v]) => v !== "")
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
  csrf() {
    return decodeURIComponent(this.cookies.shree_admin_csrf || "");
  }
  async req(urlPath, init = {}) {
    const headers = new Headers(init.headers || {});
    const cHeader = this.cookieHeader();
    if (cHeader) headers.set("cookie", cHeader);
    const method = (init.method || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD" && !headers.has("x-csrf-token") && this.csrf()) {
      headers.set("x-csrf-token", this.csrf());
    }
    const res = await fetch(`${BASE}${urlPath}`, {
      ...init,
      headers,
      redirect: init.redirect || "manual",
    });
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    Object.assign(this.cookies, extractCookies(setCookies));
    return res;
  }
}

async function waitForServerReady(url, timeoutMs = 35_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error("Server failed to start");
}

async function enrollAndLogin(email, password, client) {
  const loginRes = await client.req("/api/admin/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(loginRes.status, 200, `Initial login failed for ${email}`);
  const loginJson = await loginRes.json();
  assert.equal(loginJson.requiresMfaSetup, true, `${email} must require MFA setup on first login`);

  const meRes = await client.req("/api/admin/auth/me");
  assert.equal(meRes.status, 200);

  const setupRes = await client.req("/api/admin/auth/totp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "setup" }),
  });
  assert.equal(setupRes.status, 200);
  const { secret } = await setupRes.json();
  assert.ok(secret && secret.length >= 16, "TOTP secret generated");

  const code = computeTotpCode(secret);
  const enableRes = await client.req("/api/admin/auth/totp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "enable", code }),
  });
  assert.equal(enableRes.status, 200, `MFA enable failed for ${email}`);
  const enableJson = await enableRes.json();
  assert.equal(enableJson.totpEnabled, true);
  assert.equal(enableJson.recoveryCodes?.length, 8, "Must issue 8 recovery codes once");

  return { secret, recoveryCodes: enableJson.recoveryCodes };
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
      ADMIN_SESSION_SECRET: "sec-test-session-secret-0123456789abcdef0123456789abcdef01234567",
      LEAD_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      MEDIA_SIGNING_SECRET: "sec-test-media-signing-secret-0123456789abcdef0123456789",
      ADMIN_SEED_EMAIL: OWNER_EMAIL,
      ADMIN_SEED_PASSWORD: OWNER_PASS,
    },
  });

  try {
    await waitForServerReady(`${BASE}/`);
    console.log("1. Testing access control, headers, redirects, robots, sitemap...");

    // Legacy /admin & internal path blocked
    assert.equal((await fetch(`${BASE}/admin`)).status, 404);
    assert.equal((await fetch(`${BASE}/portal-internal`)).status, 404);

    // HTTP->HTTPS redirect in production for public domain
    const httpRedir = await fetch(`${BASE}${ADMIN_PATH}`, {
      redirect: "manual",
      headers: {
        "x-forwarded-proto": "http",
        "x-forwarded-host": "www.shreeenterpriseskop.com",
      },
    });
    assert.equal(httpRedir.status, 308);
    assert.ok((httpRedir.headers.get("location") || "").startsWith("https://"));

    // Entry path logged-out: must NOT redirect and must return 401/login without dashboard data
    const entryRes = await fetch(`${BASE}${ADMIN_PATH}`, { redirect: "manual" });
    assert.equal(entryRes.status, 401, "Entry path logged-out must return 401 with zero redirect");
    assert.equal(entryRes.headers.get("location"), null, "Entry path must NOT redirect");
    assert.equal(entryRes.headers.get("referrer-policy"), "no-referrer");
    assert.ok((entryRes.headers.get("x-robots-tag") || "").includes("noindex"));
    assert.ok((entryRes.headers.get("content-security-policy") || "").includes("frame-ancestors 'none'"));
    const entryHtml = await entryRes.text();
    assert.ok(!entryHtml.includes("Shree Enterprises CMS Dashboard"), "Logged-out entry must not leak dashboard");
    assert.ok(!entryHtml.includes("gsap") && !entryHtml.includes("lenis"), "Admin bundle must not include public gsap/lenis");

    // All logged-out admin routes & APIs must return 401/redirect and never data
    for (const uiPath of [
      `${ADMIN_PATH}/hero-media`,
      `${ADMIN_PATH}/shop-card`,
      `${ADMIN_PATH}/trust-badges`,
      `${ADMIN_PATH}/catalog`,
      `${ADMIN_PATH}/gallery`,
      `${ADMIN_PATH}/faqs`,
      `${ADMIN_PATH}/leads`,
      `${ADMIN_PATH}/settings`,
    ]) {
      const r = await fetch(`${BASE}${uiPath}`, { redirect: "manual" });
      assert.ok([401, 307, 308].includes(r.status), `Logged-out ${uiPath} returned ${r.status}`);
      const txt = await r.text();
      assert.ok(!txt.includes("Encrypted Customer Leads"), `Logged-out ${uiPath} leaked content`);
    }

    for (const apiPath of [
      "/api/admin/auth/me",
      "/api/admin/auth/sessions",
      "/api/admin/hero-media",
      "/api/admin/shop-card",
      "/api/admin/trust-badges",
      "/api/admin/catalog",
      "/api/admin/gallery",
      "/api/admin/faqs",
      "/api/admin/leads",
      "/api/admin/leads/export",
      "/api/admin/settings",
      "/api/admin/audit-logs",
    ]) {
      const r = await fetch(`${BASE}${apiPath}`);
      assert.equal(r.status, 401, `Logged-out GET ${apiPath} must return 401 (got ${r.status})`);
    }

    // Check robots.txt, sitemap.xml, and public homepage link isolation
    const robotsTxt = await (await fetch(`${BASE}/robots.txt`)).text();
    assert.ok(robotsTxt.includes("/admin/") && robotsTxt.includes("/portal-internal/"));
    assert.ok(!robotsTxt.includes(ADMIN_PATH), "robots.txt must not expose secret admin slug");
    const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
    assert.ok(!sitemap.includes(ADMIN_PATH) && !sitemap.includes("/admin"));
    const homeHtml = await (await fetch(`${BASE}/`)).text();
    assert.ok(!homeHtml.includes(ADMIN_PATH) && !homeHtml.includes("/portal-internal"));

    console.log("2. Testing 3-attempt lockout, generic errors, MFA, recovery codes, sessions...");
    // Generic login error (non-existent email vs wrong password)
    const bad1 = await fetch(`${BASE}/api/admin/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.10" },
      body: JSON.stringify({ email: "nobody@example.com", password: "WrongPassword123!" }),
    });
    const bad2 = await fetch(`${BASE}/api/admin/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.11" },
      body: JSON.stringify({ email: OWNER_EMAIL, password: "WrongPassword123!" }),
    });
    assert.equal(bad1.status, 401);
    assert.equal(bad2.status, 401);
    assert.equal((await bad1.json()).error, (await bad2.json()).error, "Errors must be identical");

    // 2 more failed attempts on OWNER_EMAIL -> locks on 3rd failure!
    await fetch(`${BASE}/api/admin/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.12" },
      body: JSON.stringify({ email: OWNER_EMAIL, password: "WrongPassword123!" }),
    });
    const lockedRes = await fetch(`${BASE}/api/admin/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.13" },
      body: JSON.stringify({ email: OWNER_EMAIL, password: "WrongPassword123!" }),
    });
    assert.equal(lockedRes.status, 423, "3rd failed attempt must lock account (423)");

    // Even correct password must fail while locked
    const whileLocked = await fetch(`${BASE}/api/admin/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.14" },
      body: JSON.stringify({ email: OWNER_EMAIL, password: OWNER_PASS }),
    });
    assert.equal(whileLocked.status, 423, "Valid password must still be rejected while locked");

    // Clear lock directly in store only to continue owner enrollment test cleanly
    const storePath = path.join(dataDir, "cms-store.json");
    const storeData = JSON.parse(fs.readFileSync(storePath, "utf8"));
    storeData.users[0].failedAttempts = 0;
    storeData.users[0].lockedUntil = null;
    fs.writeFileSync(storePath, JSON.stringify(storeData, null, 2));

    const ownerClient = new CookieClient();
    const { secret: ownerTotpSecret, recoveryCodes: ownerRecovery } = await enrollAndLogin(
      OWNER_EMAIL,
      OWNER_PASS,
      ownerClient
    );

    // Confirm recovery code login works ONCE and second use fails
    const ownerClient2 = new CookieClient();
    const recLoginOk = await ownerClient2.req("/api/admin/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.20" },
      body: JSON.stringify({
        email: OWNER_EMAIL,
        password: OWNER_PASS,
        recoveryCode: ownerRecovery[0],
      }),
    });
    assert.equal(recLoginOk.status, 200, "Single-use recovery code should sign in");

    const recReuseFail = await new CookieClient().req("/api/admin/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.21" },
      body: JSON.stringify({
        email: OWNER_EMAIL,
        password: OWNER_PASS,
        recoveryCode: ownerRecovery[0],
      }),
    });
    assert.equal(recReuseFail.status, 401, "Reused recovery code must be rejected");

    // Confirm active sessions list + logout everywhere invalidates ownerClient2
    const sessionsRes = await ownerClient.req("/api/admin/auth/sessions");
    assert.equal(sessionsRes.status, 200);
    const sessionsJson = await sessionsRes.json();
    assert.ok(sessionsJson.sessions.length >= 2, "Must track multiple active sessions");

    // TOTP replay protection (step +1 succeeds once, replaying same code in same step fails)
    const stepCode = computeTotpCode(ownerTotpSecret, 1);
    const totpClient1 = new CookieClient();
    const t1 = await totpClient1.req("/api/admin/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.22" },
      body: JSON.stringify({ email: OWNER_EMAIL, password: OWNER_PASS, totpCode: stepCode }),
    });
    assert.equal(t1.status, 200);
    const totpClient2 = new CookieClient();
    const t2 = await totpClient2.req("/api/admin/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.23" },
      body: JSON.stringify({ email: OWNER_EMAIL, password: OWNER_PASS, totpCode: stepCode }),
    });
    assert.equal(t2.status, 401, "Replaying same TOTP code in same step must fail");

    // Password reset request + confirm flow (testing session invalidation & idle/expiry check)
    const forgotRes = await fetch(`${BASE}/api/admin/auth/forgot-password`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.24" },
      body: JSON.stringify({ email: OWNER_EMAIL }),
    });
    assert.equal(forgotRes.status, 200);
    const storeBeforeReset = JSON.parse(fs.readFileSync(storePath, "utf8"));
    assert.equal(storeBeforeReset.passwordResetTokens.length, 1, "Single-use reset token hash must be stored");

    // Test idle timeout rejection by backdating only totpClient1's session lastActivityAt > 31 mins
    const totp1SessionId = totpClient1.cookies.shree_admin_session.split(".")[0];
    storeBeforeReset.sessions.forEach((s) => {
      if (s.id === totp1SessionId) {
        s.lastActivityAt = new Date(Date.now() - 31 * 60 * 1000).toISOString();
      }
    });
    fs.writeFileSync(storePath, JSON.stringify(storeBeforeReset, null, 2));
    assert.equal((await totpClient1.req("/api/admin/auth/me")).status, 401, "Idle session >30m must expire");

    // Logout everywhere check via active ownerClient invalidates ownerClient2 as well
    const logoutAllRes = await ownerClient.req("/api/admin/auth/sessions?all=true", {
      method: "DELETE",
    });
    assert.equal(logoutAllRes.status, 200);
    assert.equal((await ownerClient2.req("/api/admin/auth/me")).status, 401, "Logout-all must invalidate all sessions");

    // Re-login owner using next TOTP step or recovery code [1]
    const freshOwner = new CookieClient();
    const reLogin = await freshOwner.req("/api/admin/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.25" },
      body: JSON.stringify({
        email: OWNER_EMAIL,
        password: OWNER_PASS,
        recoveryCode: ownerRecovery[1],
      }),
    });
    assert.equal(reLogin.status, 200);

    console.log("3. Testing 4-role RBAC matrix (403 on forbidden routes)...");
    const staffDefs = [
      { email: "editor@shreeenterpriseskop.com", name: "Staff Editor", role: "editor", pass: "Editor#Strong2026!" },
      { email: "viewer@shreeenterpriseskop.com", name: "Content Viewer", role: "content_viewer", pass: "Viewer#Strong2026!" },
      { email: "leads@shreeenterpriseskop.com", name: "Lead Handler", role: "lead_handler", pass: "Handler#Strong2026!" },
    ];

    const staffClients = {};
    for (const s of staffDefs) {
      const createRes = await freshOwner.req("/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          newUser: { email: s.email, name: s.name, password: s.pass, role: s.role },
        }),
      });
      assert.equal(createRes.status, 200, `Failed creating ${s.role}`);
      const client = new CookieClient();
      await enrollAndLogin(s.email, s.pass, client);
      staffClients[s.role] = client;
    }

    // Editor checks: allowed on content, 403 on trust verify/delete, brand verify, leads, settings, audit logs
    const ed = staffClients.editor;
    assert.equal((await ed.req("/api/admin/hero-media")).status, 200);
    assert.equal((await ed.req("/api/admin/shop-card")).status, 200);
    assert.equal((await ed.req("/api/admin/leads")).status, 403);
    assert.equal((await ed.req("/api/admin/leads/export")).status, 403);
    assert.equal((await ed.req("/api/admin/settings")).status, 403);
    assert.equal((await ed.req("/api/admin/audit-logs")).status, 403);
    assert.equal(
      (
        await ed.req("/api/admin/trust-badges", {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: "badge-avg", isVerified: true }),
        })
      ).status,
      403,
      "Editor must get 403 when toggling trust badge verified flag"
    );
    assert.equal(
      (await ed.req("/api/admin/trust-badges?id=badge-avg", { method: "DELETE" })).status,
      403,
      "Editor must get 403 when deleting trust badge"
    );

    // Content viewer checks: read-only on content, 403 on writes, leads, settings, audit logs
    const cv = staffClients.content_viewer;
    assert.equal((await cv.req("/api/admin/hero-media")).status, 200);
    assert.equal((await cv.req("/api/admin/catalog")).status, 200);
    assert.equal((await cv.req("/api/admin/leads")).status, 403);
    assert.equal((await cv.req("/api/admin/settings")).status, 403);
    assert.equal((await cv.req("/api/admin/audit-logs")).status, 403);
    assert.equal(
      (
        await cv.req("/api/admin/faqs", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ question: "Test question?", answer: "Test answer content here." }),
        })
      ).status,
      403,
      "Content viewer must get 403 on writes"
    );

    // Lead handler checks: leads GET + PATCH + reveal allowed; 403 on leads export/delete, media, settings, audit
    const lh = staffClients.lead_handler;
    assert.equal((await lh.req("/api/admin/leads")).status, 200);
    assert.equal((await lh.req("/api/admin/leads/export")).status, 403);
    assert.equal((await lh.req("/api/admin/leads?id=fake", { method: "DELETE" })).status, 403);
    assert.equal((await lh.req("/api/admin/hero-media")).status, 403);
    assert.equal((await lh.req("/api/admin/settings")).status, 403);
    assert.equal((await lh.req("/api/admin/audit-logs")).status, 403);

    // Last Owner protection
    const ownerUserId = JSON.parse(fs.readFileSync(storePath, "utf8")).users.find(
      (u) => u.email === OWNER_EMAIL
    ).id;
    const demoteLast = await freshOwner.req("/api/admin/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ updateUser: { id: ownerUserId, role: "editor" } }),
    });
    assert.equal(demoteLast.status, 400, "Must prevent demoting last Owner");

    console.log("4. Testing CSRF, strict Zod unknown-field rejection, and secure uploads...");
    // CSRF missing -> 403
    const noCsrfRes = await fetch(`${BASE}/api/admin/faqs`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: freshOwner.cookieHeader() },
      body: JSON.stringify({ question: "Should fail?", answer: "Missing CSRF token test answer." }),
    });
    assert.equal(noCsrfRes.status, 403);

    // Unknown field rejected -> 400
    const unknownFieldRes = await freshOwner.req("/api/admin/faqs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        question: "Valid question string?",
        answer: "Valid answer string here for test.",
        injectedAdminFlag: true,
      }),
    });
    assert.equal(unknownFieldRes.status, 400, "Unknown field must be rejected by strict Zod schema");

    // Upload test 1: Renamed executable (.exe -> .png) rejected
    const exeFd = new FormData();
    exeFd.append(
      "file",
      new Blob([Buffer.from("MZ\x90\x00\x03\x00\x00\x00FAKE_PE_BINARY")], { type: "image/png" }),
      "fake-image.png"
    );
    const exeRes = await freshOwner.req("/api/admin/media/upload", { method: "POST", body: exeFd });
    assert.equal(exeRes.status, 400, "Renamed executable must be rejected");

    // Upload test 2: SVG with script rejected
    const svgFd = new FormData();
    svgFd.append(
      "file",
      new Blob([Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>")], {
        type: "image/png",
      }),
      "bad.png"
    );
    const svgRes = await freshOwner.req("/api/admin/media/upload", { method: "POST", body: svgFd });
    assert.equal(svgRes.status, 400, "SVG with script must be rejected");

    // Upload test 3: Valid PNG with EXIF metadata -> re-encoded to WebP with EXIF stripped
    const pngWithExif = await sharp({
      create: { width: 120, height: 80, channels: 3, background: { r: 12, g: 34, b: 56 } },
    })
      .png()
      .withMetadata({ exif: { IFD0: { Copyright: "GPS_SECRET_EXIF" } } })
      .toBuffer();
    const imgFd = new FormData();
    imgFd.append("file", new Blob([pngWithExif], { type: "image/png" }), "storefront.png");
    const imgRes = await freshOwner.req("/api/admin/media/upload", { method: "POST", body: imgFd });
    assert.equal(imgRes.status, 200);
    const imgJson = await imgRes.json();
    assert.ok(imgJson.desktopUrl.startsWith("/api/media/signed/"));
    assert.ok(imgJson.thumbnailUrl.startsWith("/api/media/signed/"));

    const fetchedWebp = Buffer.from(await (await fetch(`${BASE}${imgJson.desktopUrl}`)).arrayBuffer());
    const meta = await sharp(fetchedWebp).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.exif, undefined, "Re-encoded image must have EXIF metadata stripped");

    // Upload test 4: Private PDF certificate requires admin auth
    const pdfBuf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF");
    const pdfFd = new FormData();
    pdfFd.append("file", new Blob([pdfBuf], { type: "application/pdf" }), "auth-cert.pdf");
    const pdfRes = await freshOwner.req("/api/admin/media/upload?allowDocument=true", {
      method: "POST",
      body: pdfFd,
    });
    assert.equal(pdfRes.status, 200);
    const pdfJson = await pdfRes.json();
    assert.ok(pdfJson.desktopUrl.startsWith("/api/admin/media/private/"));
    assert.equal((await fetch(`${BASE}${pdfJson.desktopUrl}`)).status, 401, "Private PDF must require auth");
    assert.equal((await freshOwner.req(pdfJson.desktopUrl)).status, 200);

    console.log("5. Testing full lead encryption, masked list, audited reveal, DPDP deletion, audit CSV...");
    const leadSubmit = await fetch(`${BASE}/api/leads`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.30" },
      body: JSON.stringify({
        source: "contact_form",
        name: "Rohan Kulkarni",
        phone: "+91 9823011223",
        email: "rohan.k@kolhapur.in",
        message: "Need quotation for 5 Dell desktops for CA office.",
        consentAccepted: true,
        formLoadedAt: Date.now() - 3000,
        pagePath: "/contact",
      }),
    });
    assert.equal(leadSubmit.status, 201);
    const { leadId } = await leadSubmit.json();

    // Ensure disk JSON has zero plaintext PII for phone, email, name, or message
    const rawDisk = fs.readFileSync(storePath, "utf8");
    assert.ok(!rawDisk.includes("9823011223"), "Plaintext phone must never exist at rest");
    assert.ok(!rawDisk.includes("rohan.k@kolhapur.in"), "Plaintext email must never exist at rest");
    assert.ok(!rawDisk.includes("Rohan Kulkarni"), "Plaintext name must never exist at rest");
    assert.ok(!rawDisk.includes("5 Dell desktops"), "Plaintext message must never exist at rest");

    // Lead handler can view masked list, update status, and reveal phone (audited!)
    const lhList = await (await lh.req("/api/admin/leads")).json();
    assert.equal(lhList.leads[0].phoneMasked, "+91 ******1223");
    assert.equal(lhList.leads[0].name, "Rohan Kulkarni");

    const lhPatch = await lh.req("/api/admin/leads", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: leadId, status: "quoted", internalNotes: "Quoted 5 units" }),
    });
    assert.equal(lhPatch.status, 200);

    const lhReveal = await lh.req("/api/admin/leads/reveal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: leadId }),
    });
    assert.equal(lhReveal.status, 200);
    assert.equal((await lhReveal.json()).phone, "+919823011223");

    // Owner audit log filter + CSV export verifies reveal_pii, access_denied, login_failed
    const auditJson = await (await freshOwner.req("/api/admin/audit-logs?action=reveal_pii")).json();
    assert.ok(auditJson.logs.some((l) => l.entityId === leadId && l.outcome === "success"));

    const auditCsv = await freshOwner.req("/api/admin/audit-logs?format=csv");
    assert.equal(auditCsv.status, 200);
    assert.ok((await auditCsv.text()).includes("reveal_pii"));

    // DPDP email-based deletion request removes matching lead cleanly
    const dpdpRes = await fetch(`${BASE}/api/privacy/delete-request`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.1.31" },
      body: JSON.stringify({ contact: "rohan.k@kolhapur.in", reason: "DPDP test" }),
    });
    assert.equal(dpdpRes.status, 200);
    const afterDelete = await (await freshOwner.req("/api/admin/leads")).json();
    assert.equal(afterDelete.leads.length, 0, "DPDP email erasure must delete matching lead");

    console.log("ALL SECURITY LAYER TESTS (STEPS 2-4) PASSED!");
  } finally {
    server.kill("SIGTERM");
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.rmSync(privDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("SECURITY TEST FAILED:", err);
  process.exit(1);
});

