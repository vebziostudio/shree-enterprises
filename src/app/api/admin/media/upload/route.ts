import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { inspectMagicBytesAndValidate } from "@/lib/magic-bytes";
import {
  processAndStorePrivateMedia,
  scanUploadBufferForMalware,
} from "@/lib/storage";
import { checkRateLimit } from "@/lib/rate-limit";
import { emitSecurityAlert } from "@/lib/alerts";
import { appendAuditLog, mutateCmsState } from "@/lib/db";
import { captureScrubbedError } from "@/lib/error-tracker";

export async function POST(req: NextRequest) {
  const allowDocument = req.nextUrl.searchParams.get("allowDocument") === "true";
  const auth = await requireApiAuth(
    req,
    allowDocument ? "trust_badges:write_docs" : "media:upload"
  );
  if (!auth.ok) return auth.response;

  const { session, ip, userAgent } = auth;

  const uploadRate = checkRateLimit({
    key: `admin-upload:${session.userId}`,
    maxHits: 25,
    windowMs: 60 * 60 * 1000,
  });
  if (!uploadRate.allowed) {
    await emitSecurityAlert({
      type: "high_upload_volume",
      severity: "warning",
      actorEmail: session.email,
      ipAddress: ip,
      userAgent,
      details: `Upload volume threshold exceeded by ${session.email}`,
    });
    return NextResponse.json(
      { error: "Upload rate threshold reached. Wait before uploading more files." },
      { status: 429 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const mobileFile = formData.get("mobileFile");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a file." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const magicCheck = await inspectMagicBytesAndValidate(buffer, allowDocument);
    if (!magicCheck.ok) {
      return NextResponse.json({ error: magicCheck.error }, { status: 400 });
    }

    const scanRes = await scanUploadBufferForMalware(buffer, file.name);
    if (!scanRes.clean) {
      return NextResponse.json(
        { error: scanRes.reason || "Uploaded file failed malware scan." },
        { status: 400 }
      );
    }

    let mobileCropFileBuffer: Buffer | null = null;
    if (mobileFile instanceof File && mobileFile.size > 0) {
      const mobileBuf = Buffer.from(await mobileFile.arrayBuffer());
      const mMagic = await inspectMagicBytesAndValidate(mobileBuf, false);
      if (!mMagic.ok || mMagic.kind !== "image") {
        return NextResponse.json(
          { error: mMagic.ok ? "Mobile crop must be an image." : mMagic.error },
          { status: 400 }
        );
      }
      mobileCropFileBuffer = mobileBuf;
    }

    const stored = await processAndStorePrivateMedia({
      buffer,
      filename: file.name,
      mimeType: magicCheck.mime,
      kind: magicCheck.kind,
      mobileCropFileBuffer,
    });

    await mutateCmsState((draft) => {
      appendAuditLog(draft, {
        actorUserId: session.userId,
        actorEmail: session.email,
        action: "upload",
        entityType: "media",
        entityId: magicCheck.kind,
        summary: `Uploaded and sanitized ${magicCheck.kind} (${magicCheck.mime}, ${stored.fileSizeBytes} bytes)`,
        ipAddress: ip,
        userAgent,
        outcome: "success",
      });
    });

    return NextResponse.json({ ok: true, mediaType: magicCheck.kind, ...stored });
  } catch (err) {
    await captureScrubbedError(err, { route: "/api/admin/media/upload", action: "upload" });
    return NextResponse.json(
      { error: "Failed to sanitize, re-encode, and store uploaded file." },
      { status: 500 }
    );
  }
}
