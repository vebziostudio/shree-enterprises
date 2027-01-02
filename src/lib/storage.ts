import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import ffmpegPath from "ffmpeg-static";
import { getMediaSigningSecret } from "./constants";
import type { VerifiedUploadKind } from "./magic-bytes";

const execFileAsync = promisify(execFile);
const PRIVATE_UPLOADS_DIR = path.join(process.cwd(), "private_uploads");
const PRIVATE_DOCS_DIR = path.join(PRIVATE_UPLOADS_DIR, "docs");

export interface ProcessedMediaUpload {
  desktopUrl: string;
  mobileUrl: string | null;
  posterUrl: string;
  thumbnailUrl: string;
  variants: {
    webp?: string;
    avif?: string;
    mobileWebp?: string;
    thumbnailWebp?: string;
  };
  mimeType: string;
  fileSizeBytes: number;
  originalSizeBytes?: number;
  width: number;
  height: number;
}

/**
 * Adaptively compresses a raster image into a strict KB budget using Sharp (WebP/AVIF).
 * Strips EXIF/GPS metadata automatically and steps down quality/width only as needed.
 */
async function compressImageToTargetKb(
  source: Buffer,
  options: {
    format: "webp" | "avif";
    maxWidth: number;
    maxHeight?: number;
    fit?: "inside" | "cover";
    targetBytes: number;
    qualities: number[];
  }
): Promise<{ data: Buffer; width: number; height: number }> {
  const widths = [
    options.maxWidth,
    Math.round(options.maxWidth * 0.8),
    Math.round(options.maxWidth * 0.65),
  ];

  let bestResult: { data: Buffer; width: number; height: number } | null = null;

  for (let wIdx = 0; wIdx < widths.length; wIdx++) {
    const w = Math.max(320, widths[wIdx]);
    const h = options.maxHeight
      ? Math.max(200, Math.round(options.maxHeight * (w / options.maxWidth)))
      : undefined;

    for (const quality of options.qualities) {
      let pipeline = sharp(source).rotate();
      pipeline =
        options.fit === "cover" && h
          ? pipeline.resize({ width: w, height: h, fit: "cover", position: "center" })
          : pipeline.resize({ width: w, height: h, withoutEnlargement: true });

      const encoded =
        options.format === "avif"
          ? await pipeline.avif({ quality, effort: 4 }).toBuffer({ resolveWithObject: true })
          : await pipeline.webp({ quality, effort: 5 }).toBuffer({ resolveWithObject: true });

      const candidate = {
        data: encoded.data,
        width: encoded.info.width || w,
        height: encoded.info.height || h || 800,
      };
      bestResult = candidate;

      if (candidate.data.length <= options.targetBytes) {
        return candidate;
      }
    }
  }

  return bestResult!;
}

function sanitizeBaseName(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  return (
    base
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 48) || "media"
  );
}

/**
 * Generates short-lived HMAC-signed URLs for private media files (never for private documents).
 */
export function buildSignedPrivateMediaUrl(
  objectKey: string,
  ttlSeconds = 7 * 24 * 60 * 60
): string {
  const cleanKey = objectKey.replace(/[^a-zA-Z0-9._-]/g, "");
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto
    .createHmac("sha256", getMediaSigningSecret())
    .update(`${cleanKey}:${exp}`)
    .digest("base64url");
  const cdnOrigin = (process.env.MEDIA_CDN_ORIGIN || "").trim().replace(/\/+$/, "");
  const relPath = `/api/media/signed/${encodeURIComponent(cleanKey)}?exp=${exp}&sig=${sig}`;
  return cdnOrigin ? `${cdnOrigin}${relPath}` : relPath;
}

/**
 * Re-signs local /api/media/signed/<key> URLs during SSR so public product,
 * gallery, and hero images uploaded via Admin never expire after 7 days.
 */
export function refreshSignedMediaUrl(url: string): string {
  if (!url) return url;
  const match = url.match(/^(?:https?:\/\/[^/]+)?(\/api\/media\/signed\/([^?#]+))/);
  if (!match) return url;
  const cleanKey = decodeURIComponent(match[2]).replace(/[^a-zA-Z0-9._-]/g, "");
  if (!cleanKey || cleanKey.toLowerCase().endsWith(".pdf")) return url;
  return buildSignedPrivateMediaUrl(cleanKey);
}

export function buildAuthenticatedPrivateDocUrl(objectKey: string): string {
  const cleanKey = objectKey.replace(/[^a-zA-Z0-9._-]/g, "");
  return `/api/admin/media/private/${encodeURIComponent(cleanKey)}`;
}

export function verifySignedMediaParams(
  objectKey: string,
  expStr: string | null,
  sig: string | null
): boolean {
  if (!expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) return false;
  const cleanKey = objectKey.replace(/[^a-zA-Z0-9._-]/g, "");
  const expected = crypto
    .createHmac("sha256", getMediaSigningSecret())
    .update(`${cleanKey}:${exp}`)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Optional malware scanning hook when MALWARE_SCAN_WEBHOOK_URL is provided by hosting infra.
 */
export async function scanUploadBufferForMalware(
  buffer: Buffer,
  filename: string
): Promise<{ clean: boolean; reason?: string }> {
  const scanEndpoint = (process.env.MALWARE_SCAN_WEBHOOK_URL || "").trim();
  if (!scanEndpoint || !/^https:\/\//i.test(scanEndpoint)) {
    return { clean: true };
  }
  try {
    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
    const res = await fetch(scanEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.MALWARE_SCAN_API_KEY
          ? { Authorization: `Bearer ${process.env.MALWARE_SCAN_API_KEY}` }
          : {}),
      },
      body: JSON.stringify({
        filename: sanitizeBaseName(filename),
        sizeBytes: buffer.length,
        sha256,
        payloadBase64: buffer.toString("base64"),
      }),
    });
    if (!res.ok) {
      return { clean: false, reason: "Malware scanner rejected or failed to verify file." };
    }
    const json = (await res.json()) as { clean?: boolean; reason?: string };
    if (json.clean === false) {
      return { clean: false, reason: json.reason || "Malware signature detected." };
    }
    return { clean: true };
  } catch {
    return { clean: false, reason: "Malware scan service unavailable." };
  }
}

async function storePrivateObject(
  objectKey: string,
  buffer: Buffer,
  contentType: string,
  isPrivateDocument = false
): Promise<string> {
  const provider = (process.env.STORAGE_PROVIDER || "local").toLowerCase();

  if (
    provider === "supabase" &&
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    const supabaseUrl = process.env.SUPABASE_URL.replace(/\/+$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_BUCKET || "site-media-private";
    const remotePath = isPrivateDocument ? `docs/${objectKey}` : `cms/${objectKey}`;

    const uploadRes = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${remotePath}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        "Content-Type": contentType,
        "x-upsert": "true",
      },
      body: new Uint8Array(buffer),
    });

    if (!uploadRes.ok) {
      throw new Error(`Supabase private storage upload failed (${uploadRes.status})`);
    }

    if (isPrivateDocument) {
      return buildAuthenticatedPrivateDocUrl(objectKey);
    }

    const signRes = await fetch(
      `${supabaseUrl}/storage/v1/object/sign/${bucket}/${remotePath}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiresIn: 604800 }),
      }
    );
    if (signRes.ok) {
      const signJson = (await signRes.json()) as { signedURL?: string };
      if (signJson.signedURL) {
        return `${supabaseUrl}/storage/v1${signJson.signedURL}`;
      }
    }
    throw new Error("Failed to issue short-lived signed URL for private media.");
  }

  // Private local vault (never under public/)
  const targetDir = isPrivateDocument ? PRIVATE_DOCS_DIR : PRIVATE_UPLOADS_DIR;
  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(path.join(targetDir, objectKey), buffer);

  return isPrivateDocument
    ? buildAuthenticatedPrivateDocUrl(objectKey)
    : buildSignedPrivateMediaUrl(objectKey);
}

/**
 * Re-encodes every upload to strip EXIF/metadata & embedded payloads:
 * - Images -> Sharp (strips EXIF/GPS, outputs WebP, AVIF, mobile crop WebP, and 400px thumbnail WebP)
 * - Videos -> FFmpeg (-map_metadata -1 strips metadata/payloads, outputs H.264 desktop + mobile MP4 + real 1s WebP poster & thumb; FAILS CLOSED if FFmpeg fails)
 * - Documents (Certificates) -> Stored in private docs vault served ONLY via authenticated admin endpoint
 */
export async function processAndStorePrivateMedia(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  kind: VerifiedUploadKind;
  mobileCropFileBuffer?: Buffer | null;
}): Promise<ProcessedMediaUpload> {
  const stamp = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const slug = sanitizeBaseName(params.filename);

  if (params.kind === "document") {
    const pdfName = `${slug}-${stamp}.pdf`;
    const url = await storePrivateObject(pdfName, params.buffer, "application/pdf", true);
    return {
      desktopUrl: url,
      mobileUrl: null,
      posterUrl: url,
      thumbnailUrl: url,
      variants: {},
      mimeType: "application/pdf",
      fileSizeBytes: params.buffer.length,
      width: 0,
      height: 0,
    };
  }

  if (params.kind === "image") {
    const originalSizeBytes = params.buffer.length;

    const webpResult = await compressImageToTargetKb(params.buffer, {
      format: "webp",
      maxWidth: 1600,
      fit: "inside",
      targetBytes: 180 * 1024, // <= 180 KB desktop WebP
      qualities: [78, 68, 58, 48, 40],
    });

    const avifResult = await compressImageToTargetKb(params.buffer, {
      format: "avif",
      maxWidth: 1600,
      fit: "inside",
      targetBytes: 140 * 1024, // <= 140 KB desktop AVIF
      qualities: [55, 45, 38],
    });

    const mobileSource = params.mobileCropFileBuffer || params.buffer;
    const mobileResult = await compressImageToTargetKb(mobileSource, {
      format: "webp",
      maxWidth: 900,
      maxHeight: 1100,
      fit: "cover",
      targetBytes: 90 * 1024, // <= 90 KB mobile WebP
      qualities: [72, 60, 50, 40],
    });

    const thumbResult = await compressImageToTargetKb(params.buffer, {
      format: "webp",
      maxWidth: 400,
      maxHeight: 260,
      fit: "cover",
      targetBytes: 35 * 1024, // <= 35 KB thumbnail WebP
      qualities: [68, 55, 42],
    });

    const [desktopUrl, avifUrl, mobileUrl, thumbnailUrl] = await Promise.all([
      storePrivateObject(`${slug}-${stamp}.webp`, webpResult.data, "image/webp"),
      storePrivateObject(`${slug}-${stamp}.avif`, avifResult.data, "image/avif"),
      storePrivateObject(`${slug}-${stamp}-mobile.webp`, mobileResult.data, "image/webp"),
      storePrivateObject(`${slug}-${stamp}-thumb.webp`, thumbResult.data, "image/webp"),
    ]);

    return {
      desktopUrl,
      mobileUrl,
      posterUrl: desktopUrl,
      thumbnailUrl,
      variants: {
        webp: desktopUrl,
        avif: avifUrl,
        mobileWebp: mobileUrl,
        thumbnailWebp: thumbnailUrl,
      },
      mimeType: "image/webp",
      fileSizeBytes: webpResult.data.length,
      originalSizeBytes,
      width: webpResult.width || 1200,
      height: webpResult.height || 800,
    };
  }

  // Video pipeline: fail closed if FFmpeg binary is unavailable
  if (!ffmpegPath) {
    throw new Error("FFmpeg video transcoder is unavailable on server.");
  }

  await fs.mkdir(PRIVATE_UPLOADS_DIR, { recursive: true });
  const tmpInput = path.join(PRIVATE_UPLOADS_DIR, `_tmp_${stamp}.input`);
  const tmpOutDesktopMp4 = path.join(PRIVATE_UPLOADS_DIR, `_tmp_${stamp}-desktop.mp4`);
  const tmpOutMobileMp4 = path.join(PRIVATE_UPLOADS_DIR, `_tmp_${stamp}-mobile.mp4`);
  const tmpPosterJpg = path.join(PRIVATE_UPLOADS_DIR, `_tmp_${stamp}.jpg`);

  await fs.writeFile(tmpInput, params.buffer);

  try {
    await execFileAsync(ffmpegPath, [
      "-y",
      "-i",
      tmpInput,
      "-map_metadata",
      "-1",
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "26",
      "-vf",
      "scale='min(1280,iw)':-2",
      "-movflags",
      "+faststart",
      "-an",
      tmpOutDesktopMp4,
    ]);

    await execFileAsync(ffmpegPath, [
      "-y",
      "-i",
      tmpInput,
      "-map_metadata",
      "-1",
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "29",
      "-vf",
      "scale='min(720,iw)':-2",
      "-movflags",
      "+faststart",
      "-an",
      tmpOutMobileMp4,
    ]);

    await execFileAsync(ffmpegPath, [
      "-y",
      "-ss",
      "00:00:01",
      "-i",
      tmpOutDesktopMp4,
      "-vframes",
      "1",
      "-q:v",
      "4",
      tmpPosterJpg,
    ]);

    const [desktopMp4Buf, mobileMp4Buf, rawPoster] = await Promise.all([
      fs.readFile(tmpOutDesktopMp4),
      fs.readFile(tmpOutMobileMp4),
      fs.readFile(tmpPosterJpg),
    ]);

    const posterResult = await sharp(rawPoster)
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });

    const thumbBuf = await sharp(rawPoster)
      .resize({ width: 400, height: 260, fit: "cover" })
      .webp({ quality: 75 })
      .toBuffer();

    const [desktopUrl, mobileUrl, posterUrl, thumbnailUrl] = await Promise.all([
      storePrivateObject(`${slug}-${stamp}.mp4`, desktopMp4Buf, "video/mp4"),
      storePrivateObject(`${slug}-${stamp}-mobile.mp4`, mobileMp4Buf, "video/mp4"),
      storePrivateObject(`${slug}-${stamp}-poster.webp`, posterResult.data, "image/webp"),
      storePrivateObject(`${slug}-${stamp}-thumb.webp`, thumbBuf, "image/webp"),
    ]);

    return {
      desktopUrl,
      mobileUrl,
      posterUrl,
      thumbnailUrl,
      variants: {
        thumbnailWebp: thumbnailUrl,
      },
      mimeType: "video/mp4",
      fileSizeBytes: desktopMp4Buf.length,
      width: posterResult.info.width || 1280,
      height: posterResult.info.height || 720,
    };
  } finally {
    await Promise.all([
      fs.unlink(tmpInput).catch(() => {}),
      fs.unlink(tmpOutDesktopMp4).catch(() => {}),
      fs.unlink(tmpOutMobileMp4).catch(() => {}),
      fs.unlink(tmpPosterJpg).catch(() => {}),
    ]);
  }
}

export async function readPrivateUploadObject(
  objectKey: string,
  fromDocsVault = false
): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  const cleanKey = path.basename(objectKey).replace(/[^a-zA-Z0-9._-]/g, "");
  if (!cleanKey) return null;
  const ext = path.extname(cleanKey).toLowerCase();

  // Never serve PDF documents via the public signed media route
  if (!fromDocsVault && ext === ".pdf") {
    return null;
  }

  const provider = (process.env.STORAGE_PROVIDER || "local").toLowerCase();
  if (
    fromDocsVault &&
    provider === "supabase" &&
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    const supabaseUrl = process.env.SUPABASE_URL.replace(/\/+$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_BUCKET || "site-media-private";
    const remoteRes = await fetch(
      `${supabaseUrl}/storage/v1/object/${bucket}/docs/${cleanKey}`,
      {
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
        },
      }
    );
    if (!remoteRes.ok) return null;
    const arrBuf = await remoteRes.arrayBuffer();
    return {
      buffer: Buffer.from(arrBuf),
      contentType: ext === ".pdf" ? "application/pdf" : "application/octet-stream",
    };
  }

  const baseDir = fromDocsVault ? PRIVATE_DOCS_DIR : PRIVATE_UPLOADS_DIR;
  const fullPath = path.join(baseDir, cleanKey);

  try {
    const buffer = await fs.readFile(fullPath);
    const mimeMap: Record<string, string> = {
      ".webp": "image/webp",
      ".avif": "image/avif",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".mp4": "video/mp4",
      ".webm": "video/webm",
      ".pdf": "application/pdf",
    };
    return {
      buffer,
      contentType: mimeMap[ext] || "application/octet-stream",
    };
  } catch {
    return null;
  }
}
