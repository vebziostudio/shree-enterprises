import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { CSRF_COOKIE_NAME, getAdminSigningSecret } from "./constants";

export function generateCsrfToken(): string {
  const nonce = crypto.randomBytes(24).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAdminSigningSecret())
    .update(nonce)
    .digest("base64url");
  return `${nonce}.${sig}`;
}

export function verifyCsrfTokenFormat(token: string | undefined): boolean {
  if (!token) return false;
  const [nonce, sig] = token.split(".");
  if (!nonce || !sig) return false;
  const expected = crypto
    .createHmac("sha256", getAdminSigningSecret())
    .update(nonce)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function validateCsrfRequest(req: NextRequest): Promise<boolean> {
  const headerToken = req.headers.get("x-csrf-token") || "";
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(CSRF_COOKIE_NAME)?.value || "";

  if (!headerToken || !cookieToken) return false;
  if (!verifyCsrfTokenFormat(headerToken) || !verifyCsrfTokenFormat(cookieToken)) return false;

  const a = Buffer.from(headerToken);
  const b = Buffer.from(cookieToken);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

