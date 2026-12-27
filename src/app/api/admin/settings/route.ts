import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  requireApiAuth,
  revokeAllUserSessions,
} from "@/lib/auth";
import { hashPasswordArgon2id, isPasswordBreached, validatePasswordStrength } from "@/lib/password";
import { emitSecurityAlert } from "@/lib/alerts";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { revalidatePublicSite } from "@/lib/revalidate";
import { sanitizePlainText } from "@/lib/sanitize";
import { settingsPutSchema } from "@/lib/admin-validators";
import { normalizeUserRole } from "@/lib/rbac";
import { reencryptField } from "@/lib/crypto-fields";
import type { PermissionKey } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "settings:read");
  if (!auth.ok) return auth.response;

  const state = await readCmsState();
  const now = Date.now();

  return NextResponse.json({
    settings: {
      ...state.settings,
      alertWebhookUrl: state.settings.alertWebhookUrl ? "Configured (hidden)" : "",
    },
    pageSeo: state.pageSeo,
    announcements: state.announcements,
    deletionRequests: state.deletionRequests,
    auditLogs: state.auditLogs.slice(0, 100),
    users: state.users
      .filter((u) => !u.deletedAt)
      .map((u) => {
        const activeSessions = state.sessions
          .filter(
            (s) => s.userId === u.id && !s.revokedAt && Date.parse(s.expiresAt) > now
          )
          .map((s) => ({
            id: s.id,
            deviceLabel: s.deviceLabel || "Browser Session",
            ipAddress: s.ipAddress,
            lastActivityAt: s.lastActivityAt,
          }));
        return {
          id: u.id,
          email: u.email,
          name: u.name,
          role: normalizeUserRole(u.role),
          customPermissions: u.customPermissions || null,
          totpEnabled: u.totpEnabled,
          isActive: u.isActive,
          isLocked: Boolean(u.lockedUntil && Date.parse(u.lockedUntil) > now),
          lastLoginAt: u.lastLoginAt,
          activeSessions,
        };
      }),
  });
}

export async function PUT(req: NextRequest) {
  const rawBody = (await req.json().catch(() => null)) as {
    newUser?: unknown;
    updateUser?: unknown;
  } | null;

  const requiredPerm =
    rawBody && (rawBody.newUser || rawBody.updateUser)
      ? ("users:manage" as const)
      : ("settings:write" as const);

  const auth = await requireApiAuth(req, requiredPerm);
  if (!auth.ok) return auth.response;

  const parsed = settingsPutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings payload." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const stateSnapshot = await readCmsState();

  if (body.newUser) {
    const email = body.newUser.email.trim().toLowerCase();
    const strength = validatePasswordStrength(body.newUser.password);
    if (!strength.ok) {
      return NextResponse.json({ error: strength.error }, { status: 400 });
    }
    if (await isPasswordBreached(body.newUser.password)) {
      return NextResponse.json(
        { error: "Password appears in breach lists. Pick a stronger unique password." },
        { status: 400 }
      );
    }
    const newHash = await hashPasswordArgon2id(body.newUser.password);

    try {
      await mutateCmsState((draft) => {
        if (draft.users.some((u) => u.email.toLowerCase() === email && !u.deletedAt)) {
          throw new Error("A user with this email already exists.");
        }
        draft.users.push({
          id: `user-${crypto.randomUUID().slice(0, 8)}`,
          email,
          name: sanitizePlainText(body.newUser!.name) || email,
          role: body.newUser!.role,
          customPermissions: (body.newUser!.customPermissions as PermissionKey[] | null) ?? null,
          passwordHash: newHash,
          totpEnabled: false,
          totpRequired: true,
          totpSecretEncrypted: null,
          recoveryCodesHashes: [],
          passwordChangedAt: new Date().toISOString(),
          failedAttempts: 0,
          lockedUntil: null,
          isActive: true,
          lastLoginAt: null,
          knownDeviceHashes: [],
          deletedAt: null,
          createdAt: new Date().toISOString(),
        });
        appendAuditLog(draft, {
          actorUserId: auth.session.userId,
          actorEmail: auth.session.email,
          action: "create",
          entityType: "user",
          entityId: email,
          summary: `Created admin user ${email} (${body.newUser!.role}, mandatory MFA)`,
          changedFields: { role: { before: null, after: body.newUser!.role } },
          ipAddress: auth.ip,
          userAgent: auth.userAgent,
          outcome: "success",
        });
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Could not create user." },
        { status: 400 }
      );
    }

    await emitSecurityAlert(
      {
        type: "new_admin_user",
        severity: "warning",
        actorEmail: auth.session.email,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        details: `New admin account created: ${email} (${body.newUser.role})`,
        recipients: stateSnapshot.settings.notificationRecipients,
      },
      stateSnapshot.settings.alertWebhookUrl
    );

    return NextResponse.json({ ok: true });
  }

  if (body.updateUser) {
    const upd = body.updateUser;
    const targetUser = stateSnapshot.users.find((u) => u.id === upd.id && !u.deletedAt);
    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const activeOwners = stateSnapshot.users.filter(
      (u) => normalizeUserRole(u.role) === "owner" && u.isActive && !u.deletedAt
    );
    const isTargetActiveOwner =
      normalizeUserRole(targetUser.role) === "owner" && targetUser.isActive;
    const wouldLoseOwner =
      isTargetActiveOwner &&
      (upd.remove || upd.isActive === false || (upd.role && upd.role !== "owner"));

    if (wouldLoseOwner && activeOwners.length <= 1) {
      return NextResponse.json(
        { error: "Cannot remove, disable, or demote the last active Owner account." },
        { status: 400 }
      );
    }

    const roleChanged = Boolean(upd.role && upd.role !== normalizeUserRole(targetUser.role));
    const beforeRole = normalizeUserRole(targetUser.role);

    await mutateCmsState((draft) => {
      const target = draft.users.find((u) => u.id === upd.id);
      if (!target) throw new Error("User not found");

      if (upd.remove) {
        target.isActive = false;
        target.deletedAt = new Date().toISOString();
      } else {
        if (upd.role) target.role = upd.role;
        if (upd.customPermissions !== undefined) {
          target.customPermissions = (upd.customPermissions as PermissionKey[] | null) ?? null;
        }
        if (typeof upd.isActive === "boolean") target.isActive = upd.isActive;
        if (upd.unlock) {
          target.failedAttempts = 0;
          target.lockedUntil = null;
        }
      }

      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: upd.remove ? "delete" : roleChanged ? "role_change" : "update",
        entityType: "user",
        entityId: target.id,
        summary: upd.remove
          ? `Removed user ${target.email}`
          : roleChanged
            ? `Changed role for ${target.email} from ${beforeRole} to ${target.role}`
            : `Updated user account ${target.email}`,
        changedFields: roleChanged
          ? { role: { before: beforeRole, after: target.role } }
          : undefined,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    });

    if (upd.remove || upd.isActive === false || upd.revokeSessions || roleChanged) {
      await revokeAllUserSessions(targetUser.id);
    }

    if (roleChanged) {
      await emitSecurityAlert(
        {
          type: "role_change",
          severity: "critical",
          actorEmail: auth.session.email,
          ipAddress: auth.ip,
          userAgent: auth.userAgent,
          details: `User ${targetUser.email} role changed from ${beforeRole} to ${upd.role}. All sessions revoked.`,
          recipients: stateSnapshot.settings.notificationRecipients,
        },
        stateSnapshot.settings.alertWebhookUrl
      );
    }

    return NextResponse.json({ ok: true });
  }

  await mutateCmsState((draft) => {
    if (body.settings) {
      const before = draft.settings;
      const incoming = body.settings;
      draft.settings = {
        ...before,
        trustCounters: incoming.trustCounters ?? before.trustCounters,
        holidayClosures: incoming.holidayClosures ?? before.holidayClosures,
        socialLinks: incoming.socialLinks ?? before.socialLinks,
        googleBusinessProfileUrl:
          incoming.googleBusinessProfileUrl !== undefined
            ? incoming.googleBusinessProfileUrl
            : before.googleBusinessProfileUrl,
        googleReviewCount:
          incoming.googleReviewCount !== undefined
            ? incoming.googleReviewCount
            : before.googleReviewCount,
        googleReviewRating:
          incoming.googleReviewRating !== undefined
            ? incoming.googleReviewRating
            : before.googleReviewRating,
        warrantyPolicyText: incoming.warrantyPolicyText
          ? sanitizePlainText(incoming.warrantyPolicyText)
          : before.warrantyPolicyText,
        pricingPolicyText: incoming.pricingPolicyText
          ? sanitizePlainText(incoming.pricingPolicyText)
          : before.pricingPolicyText,
        whatsappAutoReplyTemplate:
          incoming.whatsappAutoReplyTemplate !== undefined
            ? sanitizePlainText(incoming.whatsappAutoReplyTemplate)
            : before.whatsappAutoReplyTemplate,
        notificationRecipients:
          incoming.notificationRecipients ?? before.notificationRecipients,
        adminIpAllowlist: incoming.adminIpAllowlist ?? before.adminIpAllowlist,
        leadRetentionMonths: incoming.leadRetentionMonths ?? before.leadRetentionMonths,
        alertWebhookUrl:
          incoming.alertWebhookUrl && !incoming.alertWebhookUrl.includes("(hidden)")
            ? incoming.alertWebhookUrl
            : before.alertWebhookUrl,
        updatedAt: new Date().toISOString(),
      };
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "publish",
        entityType: "settings",
        entityId: "main",
        summary: "Updated site settings, IP allowlist, trust metrics, or retention policy",
        changedFields: {
          adminIpAllowlist: {
            before: before.adminIpAllowlist,
            after: draft.settings.adminIpAllowlist,
          },
          leadRetentionMonths: {
            before: before.leadRetentionMonths,
            after: draft.settings.leadRetentionMonths,
          },
        },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    }

    if (body.pageSeo) {
      draft.pageSeo = body.pageSeo.map((p) => ({
        routePath: sanitizePlainText(p.routePath),
        seoTitle: sanitizePlainText(p.seoTitle),
        metaDescription: sanitizePlainText(p.metaDescription),
        h1Override: p.h1Override ? sanitizePlainText(p.h1Override) : null,
        ogImageUrl: p.ogImageUrl,
        updatedAt: new Date().toISOString(),
      }));
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "publish",
        entityType: "page_seo",
        entityId: "bulk",
        summary: `Updated SEO metadata (${body.pageSeo.length} routes)`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    }

    if (body.announcements) {
      draft.announcements = body.announcements.map((a) => ({
        ...a,
        title: sanitizePlainText(a.title),
        message: sanitizePlainText(a.message),
        ctaLabel: sanitizePlainText(a.ctaLabel),
      }));
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "publish",
        entityType: "announcements",
        entityId: "schedule",
        summary: "Updated scheduled announcements / banners",
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    }

    if (body.rotateEncryptionKey) {
      draft.leads = draft.leads.map((l) => ({
        ...l,
        nameEncrypted: l.nameEncrypted ? reencryptField(l.nameEncrypted) : l.nameEncrypted,
        phoneEncrypted: reencryptField(l.phoneEncrypted),
        emailEncrypted: l.emailEncrypted ? reencryptField(l.emailEncrypted) : l.emailEncrypted,
        messageEncrypted: l.messageEncrypted
          ? reencryptField(l.messageEncrypted)
          : l.messageEncrypted,
        internalNotesEncrypted: l.internalNotesEncrypted
          ? reencryptField(l.internalNotesEncrypted)
          : l.internalNotesEncrypted,
        keyVersion: (l.keyVersion || 1) + 1,
      }));
      draft.settings.keyVersion = (draft.settings.keyVersion || 1) + 1;
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "update",
        entityType: "encryption_key",
        entityId: `v${draft.settings.keyVersion}`,
        summary: `Re-encrypted ${draft.leads.length} lead records under current key`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    }

    draft.settings.lastPublishedAt = new Date().toISOString();
    draft.settings.lastCacheRefreshAt = new Date().toISOString();
    draft.settings.lastCacheRefreshOk = true;
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true });
}
