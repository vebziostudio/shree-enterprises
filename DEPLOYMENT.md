# DEPLOYMENT, CI/CD & DISASTER RECOVERY GUIDE — Shree Enterprises

## 1. Deployment Overview

Shree Enterprises' built artifact (`dist/`) is pure static HTML, CSS, JavaScript, SVGs, and `.vcf` assets compatible with **GitHub Pages**, **Netlify**, and **Vercel** on their free tiers with custom domain support (`www.shreeenterpriseskop.com`).

---

## 2. Platform Configuration Files Included

| Platform | Configuration File | Build Command | Publish Directory | Security Headers |
| :--- | :--- | :--- | :--- | :--- |
| **Netlify** | `netlify.toml` + `dist/_headers` | `npm run build` | `dist` | Full HTTP headers (CSP, HSTS, XFO, XCTO, Permissions-Policy) |
| **Vercel** | `vercel.json` | `npm run build` | `dist` | Full HTTP headers + clean 404 handling |
| **GitHub Pages** | `.github/workflows/ci-deploy.yml` | `npm run build` | `dist` | Meta CSP + CNAME (`www.shreeenterpriseskop.com`) |

---

## 3. Environment Strategy (Staging vs Production)

- **Local Development (`dev`):** `npm run dev` serves `dist/` (or rebuilds) at `http://127.0.0.1:4173` using `SITE_URL=http://127.0.0.1:4173`.
- **Staging / Preview (`staging`):**
  - **Netlify / Vercel:** Every Pull Request automatically builds an isolated Deploy Preview URL before merging to `main`.
  - **GitHub Pages:** Pull requests run the full CI gate (`build`, `test`, `test:security`, `test:e2e`, `check-links`) and upload the `dist/` artifact for inspection without overwriting production.
- **Production (`prod`):** Merging to `main` triggers `.github/workflows/ci-deploy.yml` (or Netlify/Vercel Git integration) to publish `dist/` to `https://www.shreeenterpriseskop.com`.

---

## 4. Custom Domain DNS Setup (`www.shreeenterpriseskop.com`)

1. **Primary (`www.shreeenterpriseskop.com`):** Add a `CNAME` record pointing `www` to your chosen host:
   - GitHub Pages: `<github-username>.github.io`
   - Netlify: `<site-name>.netlify.app`
   - Vercel: `cname.vercel-dns.com`
2. **Apex Redirect (`shreeenterpriseskop.com` -> `www.shreeenterpriseskop.com`):** Configure `A` / `ALIAS` records per host instructions and enable **Force HTTPS / TLS 1.3**.
3. **GitHub Pages CNAME:** Set `ENABLE_CNAME=true` in build environment (or include `CNAME` file) when deploying directly to GitHub Pages.

---

## 5. Rollback & Disaster Recovery Runbook

### 5.1 Instant Rollback Procedure
- **Netlify / Vercel:** Open Deployments dashboard -> select last verified green deploy -> click **Publish deploy / Instant Rollback** (RTO < 1 minute).
- **GitHub Pages / Git:**
  ```bash
  git revert <bad-commit-sha> --no-edit
  git push origin main
  ```
  CI automatically rebuilds, re-tests, and redeploys the previous known-good release (RTO < 3 minutes).

### 5.2 Disaster Recovery Objectives
- **RPO (Recovery Point Objective):** `0` commits (all code, assets, and business data live redundantly in distributed Git history).
- **RTO (Recovery Time Objective):** `< 5 minutes` (re-deploy `dist/` to any of the 3 pre-configured static providers: Netlify, Vercel, or GitHub Pages).
- **Failover Strategy:** Because `netlify.toml`, `vercel.json`, and `.github/workflows/ci-deploy.yml` are all maintained in the repository, migrating providers during an outage requires only switching DNS `CNAME` targets.

---

## 6. Monitoring & Incident Response

1. **Uptime Monitoring:** Configure free external HTTP(S) monitors (e.g., UptimeRobot or Better Stack) polling `https://www.shreeenterpriseskop.com/` every 5 minutes, alerting `shreeenterprise1010@gmail.com`.
2. **Performance Monitoring:** Periodically run Chrome Lighthouse and Google Search Console Core Web Vitals reports after custom domain launch.
3. **Incident Response:** Check platform status -> verify DNS/SSL -> rollback via Section 5.1 if caused by a recent release -> investigate root cause locally with `npm run verify`.

