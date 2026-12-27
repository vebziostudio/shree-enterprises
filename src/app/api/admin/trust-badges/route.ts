import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { revalidatePublicSite } from "@/lib/revalidate";
import { sanitizePlainText } from "@/lib/sanitize";
import {
  trustBadgeCreateSchema,
  trustBadgeUpdateSchema,
} from "@/lib/admin-validators";
import type { TrustBadgeItem } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "trust_badges:read");
  if (!auth.ok) return auth.response;

  const includeArchived = req.nextUrl.searchParams.get("includeArchived") === "true";
  const state = await readCmsState();
  return NextResponse.json({
    trustBadges: [...state.trustBadges]
      .filter((b) => (includeArchived ? true : !b.deletedAt))
      .sort((a, b) => a.sortOrder - b.sortOrder),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "trust_badges:write_docs");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = trustBadgeCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid trust badge data." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  if (
    body.isVerified &&
    !hasPermission(
      auth.session.role,
      "trust_badges:verify",
      auth.session.customPermissions
    )
  ) {
    return NextResponse.json(
      { error: "Forbidden: Only Owner role may create pre-verified trust badges." },
      { status: 403 }
    );
  }

  const created = await mutateCmsState((draft) => {
    const label = sanitizePlainText(body.label);
    const slug =
      (body.slug || label)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `badge-${Date.now()}`;
    const item: TrustBadgeItem = {
      id: `badge-${crypto.randomUUID().slice(0, 8)}`,
      slug,
      label,
      brandSlug: body.brandSlug ? sanitizePlainText(body.brandSlug) : null,
      isVerified: Boolean(body.isVerified),
      certificateDocumentUrl: body.certificateDocumentUrl ?? null,
      issuer: sanitizePlainText(body.issuer || ""),
      validUntil: body.validUntil ?? null,
      sortOrder: draft.trustBadges.length + 1,
      deletedAt: null,
      updatedAt: new Date().toISOString(),
    };
    draft.trustBadges.push(item);
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "create",
      entityType: "trust_badge",
      entityId: item.id,
      summary: `Created trust badge "${item.label}" (verified=${item.isVerified})`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
    return item;
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, badge: created }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(req, "trust_badges:write_docs");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = trustBadgeUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid trust badge update." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const state = await readCmsState();
  const existing = state.trustBadges.find((b) => b.id === body.id);
  if (!existing) {
    return NextResponse.json({ error: "Trust badge not found." }, { status: 404 });
  }

  // Only Owner (or explicit trust_badges:verify holder) may toggle verification flag or restore deleted badges
  const changingVerify =
    typeof body.isVerified === "boolean" && body.isVerified !== existing.isVerified;
  if (
    (changingVerify || body.restore) &&
    !hasPermission(
      auth.session.role,
      "trust_badges:verify",
      auth.session.customPermissions
    )
  ) {
    await mutateCmsState((draft) => {
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "access_denied",
        entityType: "trust_badge",
        entityId: existing.id,
        summary: `Blocked non-Owner attempt to toggle verification on "${existing.label}"`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "denied",
      });
    });
    return NextResponse.json(
      { error: "Forbidden: Only Owner role may change badge verification status." },
      { status: 403 }
    );
  }

  const updated = await mutateCmsState((draft) => {
    const idx = draft.trustBadges.findIndex((b) => b.id === body.id);
    if (idx === -1) throw new Error("Trust badge not found");
    const before = draft.trustBadges[idx];
    const next: TrustBadgeItem = {
      ...before,
      label: body.label !== undefined ? sanitizePlainText(body.label) : before.label,
      brandSlug: body.brandSlug !== undefined ? body.brandSlug : before.brandSlug,
      issuer: body.issuer !== undefined ? sanitizePlainText(body.issuer) : before.issuer,
      validUntil: body.validUntil !== undefined ? body.validUntil : before.validUntil,
      certificateDocumentUrl:
        body.certificateDocumentUrl !== undefined
          ? body.certificateDocumentUrl
          : before.certificateDocumentUrl,
      isVerified:
        typeof body.isVerified === "boolean" ? body.isVerified : before.isVerified,
      deletedAt: body.restore ? null : before.deletedAt,
      updatedAt: new Date().toISOString(),
    };
    draft.trustBadges[idx] = next;
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: body.restore ? "restore" : "update",
      entityType: "trust_badge",
      entityId: next.id,
      summary: `Updated trust badge "${next.label}"`,
      changedFields: {
        isVerified: { before: before.isVerified, after: next.isVerified },
        validUntil: { before: before.validUntil, after: next.validUntil },
        certificateDocumentUrl: {
          before: Boolean(before.certificateDocumentUrl),
          after: Boolean(next.certificateDocumentUrl),
        },
      },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
    return next;
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, badge: updated });
}

export async function DELETE(req: NextRequest) {
  // Spec 3.4: removing a badge requires the Owner role
  const auth = await requireApiAuth(req, "trust_badges:delete");
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await mutateCmsState((draft) => {
    const target = draft.trustBadges.find((b) => b.id === id);
    if (!target) throw new Error("Trust badge not found");
    target.deletedAt = new Date().toISOString();
    target.isVerified = false;
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "delete",
      entityType: "trust_badge",
      entityId: id,
      summary: `Removed trust badge "${target.label}" (30-day undo)`,
      changedFields: { isVerified: { before: true, after: false } },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true });
}
