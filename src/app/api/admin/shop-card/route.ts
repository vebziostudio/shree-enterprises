import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { revalidatePublicSite } from "@/lib/revalidate";
import { sanitizePlainText } from "@/lib/sanitize";
import { shopCardUpdateSchema } from "@/lib/admin-validators";
import { normalizeIndianPhone } from "@/lib/validators";
import type { ShopCardConfig } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "shop_card:read");
  if (!auth.ok) return auth.response;

  const state = await readCmsState();
  return NextResponse.json({ shopCard: state.shopCard });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(req, "shop_card:write");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = shopCardUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Please verify phone numbers, email, address, and URL fields.",
      },
      { status: 400 }
    );
  }

  const updates = parsed.data;
  const updated = await mutateCmsState((draft) => {
    const before = draft.shopCard;
    const normalizedPhone = normalizeIndianPhone(updates.phoneE164 || updates.phoneDisplay);
    const normalizedWaDigits = normalizeIndianPhone(
      updates.whatsappDigits || updates.whatsappDisplay
    ).replace(/^\+/, "");

    const next: ShopCardConfig = {
      ...before,
      businessName: sanitizePlainText(updates.businessName),
      ownerName: sanitizePlainText(updates.ownerName),
      ownerTitle: sanitizePlainText(updates.ownerTitle),
      tagline: sanitizePlainText(updates.tagline),
      shortBio: sanitizePlainText(updates.shortBio),
      phoneDisplay: sanitizePlainText(updates.phoneDisplay),
      phoneE164: normalizedPhone,
      whatsappDisplay: sanitizePlainText(updates.whatsappDisplay),
      whatsappDigits: normalizedWaDigits,
      email: updates.email.trim().toLowerCase(),
      websiteUrl: updates.websiteUrl.trim(),
      streetAddress: sanitizePlainText(updates.streetAddress),
      locality: sanitizePlainText(updates.locality),
      city: sanitizePlainText(updates.city),
      state: sanitizePlainText(updates.state),
      postalCode: updates.postalCode.trim(),
      country: sanitizePlainText(updates.country),
      googleMapsUrl: updates.googleMapsUrl.trim(),
      googleMapsEmbedUrl: updates.googleMapsEmbedUrl.trim(),
      geoLat: updates.geoLat,
      geoLng: updates.geoLng,
      openingHours: updates.openingHours,
      openingHoursNote: sanitizePlainText(updates.openingHoursNote),
      themePrimaryColor: updates.themePrimaryColor,
      themeAccentColor: updates.themeAccentColor,
      themeSurfaceColor: updates.themeSurfaceColor,
      qrDefaultMode: updates.qrDefaultMode,
      updatedAt: new Date().toISOString(),
    };
    draft.shopCard = next;
    draft.settings.lastPublishedAt = new Date().toISOString();
    draft.settings.lastCacheRefreshAt = new Date().toISOString();
    draft.settings.lastCacheRefreshOk = true;

    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "publish",
      entityType: "shop_card",
      entityId: "main",
      summary: "Updated Official Digital Business Card & NAP settings",
      changedFields: {
        phoneDisplay: { before: before.phoneDisplay, after: next.phoneDisplay },
        whatsappDisplay: { before: before.whatsappDisplay, after: next.whatsappDisplay },
        openingHours: { before: Boolean(before.openingHours), after: Boolean(next.openingHours) },
      },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
    return next;
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, shopCard: updated });
}
