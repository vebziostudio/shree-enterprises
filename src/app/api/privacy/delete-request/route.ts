import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { deletionRequestSchema, normalizeIndianPhone } from "@/lib/validators";
import { extractRequestIp, extractUserAgent } from "@/lib/auth";
import { hashLookupValue, maskEmail, maskPhone } from "@/lib/crypto-fields";
import { checkRateLimit } from "@/lib/rate-limit";
import { appendAuditLog, mutateCmsState } from "@/lib/db";
import { sanitizePlainText } from "@/lib/sanitize";
import { verifyTurnstileToken } from "@/lib/turnstile";

export async function POST(req: NextRequest) {
  try {
    const ip = extractRequestIp(req);
    const ua = extractUserAgent(req);
    const limit = checkRateLimit({
      key: `dpdp-del:${ip}`,
      maxHits: 4,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many deletion requests. Please call +91 8446081010 directly." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = deletionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid deletion request." },
        { status: 400 }
      );
    }

    const turnstileRes = await verifyTurnstileToken({
      token: parsed.data.turnstileToken,
      ip,
    });
    if (!turnstileRes.ok) {
      return NextResponse.json({ error: turnstileRes.error }, { status: 400 });
    }

    const rawContact = parsed.data.contact.trim();
    const isEmail = rawContact.includes("@");
    const normalized = isEmail
      ? rawContact.toLowerCase()
      : normalizeIndianPhone(rawContact);

    const contactHash = hashLookupValue(normalized);
    const contactMasked = isEmail ? maskEmail(rawContact) : maskPhone(normalized);

    const removedCount = await mutateCmsState((draft) => {
      const beforeCount = draft.leads.length;
      draft.leads = draft.leads.filter((l) =>
        isEmail ? l.emailHash !== contactHash : l.phoneHash !== contactHash
      );
      const removed = beforeCount - draft.leads.length;

      draft.deletionRequests.unshift({
        id: crypto.randomUUID(),
        contactMasked,
        contactHash,
        reason: sanitizePlainText(parsed.data.reason),
        status: removed > 0 ? "completed" : "pending",
        createdAt: new Date().toISOString(),
        completedAt: removed > 0 ? new Date().toISOString() : null,
      });

      appendAuditLog(draft, {
        actorUserId: "dpdp-public-requester",
        actorEmail: contactMasked,
        action: "dpdp_purge",
        entityType: "leads",
        entityId: contactMasked,
        summary: `DPDP Act 2023 deletion request (${removed} matching lead record(s) removed)`,
        ipAddress: ip,
        userAgent: ua,
        outcome: "success",
      });

      return removed;
    });

    return NextResponse.json({
      ok: true,
      message:
        removedCount > 0
          ? "Matching inquiry record(s) have been permanently erased."
          : "Your DPDP Act 2023 deletion request has been logged for verification.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process request right now." },
      { status: 500 }
    );
  }
}
