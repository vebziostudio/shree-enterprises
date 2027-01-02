import { SettingsManager, type SafeStaffUser } from "@/components/admin/SettingsManager";
import { DEFAULT_PAGE_SIZE } from "@/lib/constants";
import { readCmsState } from "@/lib/db";
import { getServerNowMs } from "@/lib/media-scheduler";
import { requirePortalSession } from "@/lib/portal-guard";
import { normalizeUserRole } from "@/lib/rbac";
import { listAllRecycledItems } from "@/lib/product-dedupe";

export const dynamic = "force-dynamic";

export default async function PortalSettingsPage() {
  const { session, basePath } = await requirePortalSession(["owner"], "settings:read");
  const state = await readCmsState();
  const now = getServerNowMs();

  const safeUsers: SafeStaffUser[] = state.users
    .filter((u) => !u.deletedAt)
    .map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: normalizeUserRole(u.role),
      customPermissions: u.customPermissions || null,
      totpEnabled: u.totpEnabled,
      isActive: u.isActive,
      isLocked: Boolean(u.lockedUntil && Date.parse(u.lockedUntil) > now),
      lastLoginAt: u.lastLoginAt,
      activeSessions: state.sessions
        .filter((s) => s.userId === u.id && !s.revokedAt && Date.parse(s.expiresAt) > now)
        .map((s) => ({
          id: s.id,
          deviceLabel: s.deviceLabel || "Browser Session",
          ipAddress: s.ipAddress,
          lastActivityAt: s.lastActivityAt,
        })),
    }));

  const integrationStatus = {
    turnstileConfigured: Boolean(
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY
    ),
    ga4Configured: Boolean(process.env.NEXT_PUBLIC_GA_ID || process.env.NEXT_PUBLIC_GA4_ID),
    gtmConfigured: Boolean(process.env.NEXT_PUBLIC_GTM_ID),
    sentryConfigured: Boolean(process.env.SENTRY_DSN),
    alertWebhookConfigured: Boolean(
      state.settings.alertWebhookUrl || process.env.ALERT_WEBHOOK_URL
    ),
    emailAlertsConfigured: Boolean(process.env.RESEND_API_KEY && process.env.ALERT_FROM_EMAIL),
    storageProvider: process.env.STORAGE_PROVIDER || "local",
  };

  return (
    <SettingsManager
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      initialSettings={{
        ...state.settings,
        alertWebhookUrl: state.settings.alertWebhookUrl ? "Configured" : "",
      }}
      initialPageSeo={state.pageSeo}
      initialAnnouncements={state.announcements}
      initialDeletionRequests={state.deletionRequests}
      initialAuditLogs={state.auditLogs.slice(0, DEFAULT_PAGE_SIZE)}
      initialAuditTotal={state.auditLogs.length}
      initialUsers={safeUsers}
      initialRecycledItems={listAllRecycledItems(state, now)}
      integrationStatus={integrationStatus}
    />
  );
}
