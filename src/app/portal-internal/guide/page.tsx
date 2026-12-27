import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePortalSession } from "@/lib/portal-guard";
import { PERMISSION_MATRIX_DOC } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function PortalGuidePage() {
  const { session, basePath } = await requirePortalSession([
    "owner",
    "editor",
    "content_viewer",
    "lead_handler",
  ]);

  return (
    <AdminShell
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      title="Staff Admin User Guide & Permission Matrix"
      subtitle="Step-by-step plain-English guide for login, 2FA setup, hero media scheduling, shop card edits, inquiries, and locked accounts."
    >
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            1. Role &amp; Permission Matrix
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Permissions are strictly enforced on the server for every API call. Unauthorized actions return HTTP 403.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Feature</th>
                  <th className="py-2 pr-4">Owner</th>
                  <th className="py-2 pr-4">Editor</th>
                  <th className="py-2 pr-4">Content Viewer</th>
                  <th className="py-2">Lead Handler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PERMISSION_MATRIX_DOC.map((row) => (
                  <tr key={row.feature}>
                    <td className="py-2 pr-4 font-bold text-slate-900">{row.feature}</td>
                    <td className="py-2 pr-4 text-emerald-700 font-semibold">{row.owner}</td>
                    <td className="py-2 pr-4 text-slate-700">{row.editor}</td>
                    <td className="py-2 pr-4 text-slate-600">{row.content_viewer}</td>
                    <td className="py-2 text-slate-600">{row.lead_handler}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            2. Sign In, 2FA Setup &amp; Locked Accounts
          </h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
            <li>
              <strong>Sign In Safely:</strong> Bookmark your non-public CMS URL. Enter your email
              and 12+ character password, then enter the 6-digit code from your authenticator app.
            </li>
            <li>
              <strong>First-Time 2FA &amp; Recovery Codes:</strong> On first sign-in, scan the QR
              code using Google Authenticator, Microsoft Authenticator, or Authy, then verify the
              6-digit code. Download and safely store your 8 single-use recovery codes shown once.
            </li>
            <li>
              <strong>What To Do If Locked Out (3 Failed Attempts):</strong> After 3 wrong
              password or MFA attempts, the account locks automatically for 15 minutes and alerts
              the Owner. Wait 15 minutes, click <em>Forgot password?</em> on the login page to
              request a 15-minute single-use reset token, or ask the Owner to click <em>Unlock</em>{" "}
              in{" "}
              <Link href={`${basePath}/settings`} className="font-bold text-[#c62828] underline">
                User Management
              </Link>.
            </li>
            <li>
              <strong>Active Sessions &amp; Logout Everywhere:</strong> Click{" "}
              <em>Active Sessions</em> in the left sidebar at any time to check signed-in devices
              or sign out from all browsers immediately.
            </li>
          </ol>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            3. Uploading Hero Media &amp; Scheduling Seasonal Sets
          </h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
            <li>
              Open{" "}
              <Link href={`${basePath}/hero-media`} className="font-bold text-[#c62828] underline">
                Hero Background Media
              </Link>{" "}
              and choose a desktop photo/video (JPG, PNG, WebP, AVIF, MP4, WebM) plus an optional
              mobile portrait crop. Every upload automatically strips EXIF/GPS metadata.
            </li>
            <li>
              Add clear Alt Text, select a <em>Season Tag</em> (Diwali, Monsoon, Back-to-School, or
              custom), set Start and End dates, and click <em>Preview on Site</em> before
              publishing.
            </li>
            <li>
              Outside seasonal dates, your <em>Default</em> hero set plays automatically.
            </li>
          </ol>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            4. Editing the Shop Card &amp; Managing Inquiries
          </h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
            <li>
              <strong>Shop Card:</strong> Update Amit Gadgil&apos;s phone, WhatsApp, address, and
              store opening hours in{" "}
              <Link href={`${basePath}/shop-card`} className="font-bold text-[#c62828] underline">
                Shop Card &amp; Hours
              </Link>
              . Check both Desktop and Mobile previews and the auto-generated QR code before saving.
            </li>
            <li>
              <strong>Managing Inquiries:</strong> Open{" "}
              <Link href={`${basePath}/leads`} className="font-bold text-[#c62828] underline">
                Customer Inquiries
              </Link>
              . Phone numbers stay masked (<code>+91 ******1234</code>). Owner or Lead Handler
              accounts can click <em>Reveal Contact</em> (audited) and reply directly on WhatsApp.
            </li>
            <li>
              <strong>Spam &amp; Retention:</strong> Mark unwanted messages as <em>Spam</em> and
              click <em>Block Spam</em> to stop repeat submissions. Inactive closed inquiries purge
              automatically after 24 months under the DPDP Act, 2023.
            </li>
          </ol>
        </section>
      </div>
    </AdminShell>
  );
}
