export async function verifyTurnstileToken(params: {
  token: string;
  ip: string;
}): Promise<{ ok: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  const hasPublicKey = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim());

  // Enforce fail-closed whenever Turnstile secret or site key is configured (or strictly required).
  if (!secret) {
    if (hasPublicKey || process.env.REQUIRE_TURNSTILE === "true") {
      return { ok: false, error: "Bot protection (Turnstile) is not configured on server." };
    }
    return { ok: true };
  }

  if (!params.token) {
    return { ok: false, error: "Please complete the human verification check." };
  }

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", params.token);
    if (params.ip && params.ip !== "local") form.set("remoteip", params.ip);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });

    if (!res.ok) {
      return { ok: false, error: "Verification service unreachable. Please try again." };
    }
    const json = (await res.json()) as { success?: boolean };
    if (!json.success) {
      return { ok: false, error: "Verification failed. Please retry the security check." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Unable to verify security check." };
  }
}

