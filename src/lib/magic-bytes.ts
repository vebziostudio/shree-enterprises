import { fileTypeFromBuffer } from "file-type";

export const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export const ALLOWED_VIDEO_MIME = new Set([
  "video/mp4",
  "video/webm",
]);

export const ALLOWED_DOC_MIME = new Set([
  "application/pdf",
]);

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_VIDEO_SIZE = 25 * 1024 * 1024; // 25 MB
export const MAX_DOC_SIZE = 10 * 1024 * 1024; // 10 MB

export type VerifiedUploadKind = "image" | "video" | "document";

function hasExecutableOrScriptHeader(buffer: Buffer): boolean {
  // PE/MZ executable (.exe, .dll), ELF binary, Mach-O, shebang scripts
  if (buffer[0] === 0x4d && buffer[1] === 0x5a) return true; // MZ
  if (
    buffer[0] === 0x7f &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x4c &&
    buffer[3] === 0x46
  ) {
    return true; // ELF
  }
  if (buffer[0] === 0x23 && buffer[1] === 0x21) return true; // #! script
  if (
    (buffer[0] === 0xfe && buffer[1] === 0xed && buffer[2] === 0xfa) ||
    (buffer[0] === 0xcf && buffer[1] === 0xfa && buffer[2] === 0xed)
  ) {
    return true; // Mach-O
  }
  return false;
}

/**
 * Verifies real MIME type strictly from file magic bytes — never trusts client headers.
 * Rejects unsanitized SVGs, executables (PE/ELF/Mach-O), scripts, and archives (ZIP/RAR/7z/GZ).
 */
export async function inspectMagicBytesAndValidate(
  buffer: Buffer,
  allowDocument = false
): Promise<
  | { ok: true; kind: VerifiedUploadKind; mime: string }
  | { ok: false; error: string }
> {
  if (!buffer || buffer.length < 12) {
    return { ok: false, error: "File is empty or corrupted." };
  }

  if (hasExecutableOrScriptHeader(buffer)) {
    return {
      ok: false,
      error: "Executable and script binaries are blocked for security.",
    };
  }

  // Explicitly block text-based XML / SVG / HTML / script payloads
  const headText = buffer.subarray(0, 512).toString("utf8").toLowerCase();
  if (
    headText.includes("<svg") ||
    headText.includes("<script") ||
    headText.includes("<!doctype") ||
    headText.includes("<html") ||
    headText.includes("<?php")
  ) {
    return {
      ok: false,
      error: "SVG/HTML/script payloads are blocked for security. Upload raster JPG, PNG, WebP, or AVIF.",
    };
  }

  const detected = await fileTypeFromBuffer(buffer);
  if (!detected) {
    return {
      ok: false,
      error: "Unrecognized binary file signature. Upload JPG, PNG, WebP, AVIF, MP4, WebM, or PDF.",
    };
  }

  const mime = detected.mime.toLowerCase();

  if (ALLOWED_IMAGE_MIME.has(mime)) {
    if (buffer.length > MAX_IMAGE_SIZE) {
      return { ok: false, error: "Image exceeds the 5 MB upload size limit." };
    }
    return { ok: true, kind: "image", mime };
  }

  if (ALLOWED_VIDEO_MIME.has(mime)) {
    if (buffer.length > MAX_VIDEO_SIZE) {
      return { ok: false, error: "Video exceeds the 25 MB upload size limit." };
    }
    return { ok: true, kind: "video", mime };
  }

  if (allowDocument && ALLOWED_DOC_MIME.has(mime)) {
    if (buffer.length > MAX_DOC_SIZE) {
      return { ok: false, error: "Certificate PDF exceeds the 10 MB upload size limit." };
    }
    return { ok: true, kind: "document", mime };
  }

  return {
    ok: false,
    error: `Blocked unsupported or hazardous file signature (${detected.mime}).`,
  };
}
