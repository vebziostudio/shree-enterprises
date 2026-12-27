import { NextRequest, NextResponse } from "next/server";
import { leadSubmissionSchema, normalizeIndianPhone } from "@/lib/validators";
import { readCmsState, saveLeadToDb } from "@/lib/db";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { sanitizePlainText } from "@/lib/sanitize";
import {
  encryptField,
  hashLookupValue,
  maskEmail,
  maskName,
  maskPhone,
} from "@/lib/crypto-fields";
import { extractRequestIp } from "@/lib/auth";
import { captureScrubbedError } from "@/lib/error-tracker";

export async function POST(req: NextRequest) {
  try {
    const ip = extractRequestIp(req);

    // Per-IP sliding-window rate limit (5 inquiries per 15 minutes)
    const ipLimit = checkRateLimit({
      key: `lead-ip:${ip}`,
      maxHits: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please try again in ${ipLimit.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = leadSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Please check all required inquiry fields.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Minimum-time-to-submit check (>= 2.0 seconds since form rendered)
    if (typeof data.formLoadedAt === "number") {
      const elapsed = Date.now() - data.formLoadedAt;
      if (elapsed < 2000) {
        return NextResponse.json(
          { error: "Submission was too fast. Please review your details and try again." },
          { status: 400 }
        );
      }
    }

    // Cloudflare Turnstile bot protection
    const turnstileRes = await verifyTurnstileToken({
      token: data.turnstileToken,
      ip,
    });
    if (!turnstileRes.ok) {
      return NextResponse.json({ error: turnstileRes.error }, { status: 400 });
    }

    const normalizedPhone = normalizeIndianPhone(data.phone);
    const phoneHash = hashLookupValue(normalizedPhone);
    const cleanEmail = sanitizePlainText(data.email).toLowerCase();
    const emailHash = cleanEmail ? hashLookupValue(cleanEmail) : "";

    const state = await readCmsState();

    // Repeat-spam blocklist check by hashed phone or email
    const blocked = (state.spamBlocklist || []).some(
      (b) => b.valueHash === phoneHash || (emailHash && b.valueHash === emailHash)
    );
    if (blocked) {
      return NextResponse.json(
        { error: "Unable to accept automated inquiries from this contact. Call +91 8446081010 directly." },
        { status: 403 }
      );
    }

    // Per-phone sliding-window rate limit (3 inquiries per 30 minutes)
    const phoneLimit = checkRateLimit({
      key: `lead-phone:${phoneHash}`,
      maxHits: 3,
      windowMs: 30 * 60 * 1000,
    });
    if (!phoneLimit.allowed) {
      return NextResponse.json(
        { error: "An inquiry with this mobile number was recently received. Please call +91 8446081010." },
        { status: 429 }
      );
    }

    const cleanName = sanitizePlainText(data.name);
    const cleanMessage = sanitizePlainText(data.message);
    const cleanCategory = data.category ? sanitizePlainText(data.category) : null;
    const cleanBrand = data.preferredBrand ? sanitizePlainText(data.preferredBrand) : null;

    const lines = [
      "Hello Shree Enterprises, I submitted an inquiry on your website:",
      `• Name: ${cleanName}`,
      `• Phone: ${normalizedPhone}`,
    ];
    if (cleanEmail) lines.push(`• Email: ${cleanEmail}`);
    if (data.useCase) lines.push(`• Use Case: ${sanitizePlainText(data.useCase)}`);
    if (data.budgetTier) lines.push(`• Tier: ${sanitizePlainText(data.budgetTier)}`);
    if (cleanCategory) lines.push(`• Category: ${cleanCategory}`);
    if (cleanBrand) lines.push(`• Preferred Brand: ${cleanBrand}`);
    if (data.quantity) lines.push(`• Quantity: ${sanitizePlainText(data.quantity)}`);
    lines.push(`• Details: ${cleanMessage}`);

    const waText = lines.join("\n");
    const whatsappUrl = buildWhatsAppUrl(waText, state.shopCard.whatsappDigits);

    const nowMs = Date.now();
    const retentionMonths = state.settings.leadRetentionMonths || 24;
    const retentionDate = new Date(nowMs);
    retentionDate.setMonth(retentionDate.getMonth() + retentionMonths);

    // Full field-level AES-256-GCM encryption for name, phone, email, and message
    const saved = await saveLeadToDb({
      source: data.source,
      name: maskName(cleanName),
      nameEncrypted: encryptField(cleanName),
      phoneEncrypted: encryptField(normalizedPhone),
      phoneMasked: maskPhone(normalizedPhone),
      phoneHash,
      emailEncrypted: cleanEmail ? encryptField(cleanEmail) : "",
      emailMasked: cleanEmail ? maskEmail(cleanEmail) : "",
      emailHash,
      useCase: data.useCase ? sanitizePlainText(data.useCase) : null,
      budgetTier: data.budgetTier ? sanitizePlainText(data.budgetTier) : null,
      category: cleanCategory,
      preferredBrand: cleanBrand,
      quantity: data.quantity ? sanitizePlainText(data.quantity) : null,
      message: "[ENCRYPTED]",
      messageEncrypted: encryptField(cleanMessage),
      whatsappPrefilledText: "[ENCRYPTED_ON_CLIENT_RESPONSE_ONLY]",
      consentAccepted: true,
      consentTimestamp: new Date(nowMs).toISOString(),
      retentionExpiresAt: retentionDate.toISOString(),
      keyVersion: state.settings.keyVersion || 1,
      pagePath: sanitizePlainText(data.pagePath || "/"),
    });

    return NextResponse.json(
      {
        ok: true,
        leadId: saved.id,
        whatsappUrl,
        whatsappText: waText,
      },
      { status: 201 }
    );
  } catch (err) {
    await captureScrubbedError(err, { route: "/api/leads", action: "create_lead" });
    return NextResponse.json(
      { error: "Unable to save your inquiry right now. Please try WhatsApp or call directly." },
      { status: 500 }
    );
  }
}
