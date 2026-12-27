const SECRET_KEYS_PATTERN =
  /password|secret|token|cookie|authorization|session|csrf|totp|recovery|key|phone|email|message|notes|dsn/i;

function scrubString(input: string): string {
  return input
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, "[REDACTED_PHONE]")
    .replace(/v1:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+/g, "[REDACTED_CIPHER]")
    .slice(0, 800);
}

export function scrubMetadata(
  meta?: Record<string, unknown>
): Record<string, unknown> {
  if (!meta) return {};
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SECRET_KEYS_PATTERN.test(key)) {
      clean[key] = "[REDACTED]";
      continue;
    }
    if (typeof value === "string") {
      clean[key] = scrubString(value);
    } else if (typeof value === "number" || typeof value === "boolean") {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Reports server errors to Sentry (when SENTRY_DSN is configured) with all PII and secrets scrubbed.
 */
export async function captureScrubbedError(
  err: unknown,
  context?: { route?: string; action?: string; extra?: Record<string, unknown> }
) {
  const message = scrubString(err instanceof Error ? err.message : String(err || "Unknown error"));
  const stack = err instanceof Error && err.stack ? scrubString(err.stack) : undefined;
  const safeExtra = scrubMetadata(context?.extra);

  console.error("[SCRUBBED_ERROR]", {
    route: context?.route,
    action: context?.action,
    message,
    ...safeExtra,
  });

  const dsn = (process.env.SENTRY_DSN || "").trim();
  if (!dsn) return;

  try {
    const parsed = new URL(dsn);
    const projectId = parsed.pathname.replace(/^\/+/, "");
    const publicKey = parsed.username;
    if (!projectId || !publicKey) return;

    const endpoint = `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`;
    const eventId = crypto.randomUUID().replace(/-/g, "");
    const header = JSON.stringify({ event_id: eventId, dsn });
    const itemHeader = JSON.stringify({ type: "event" });
    const eventBody = JSON.stringify({
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: "node",
      level: "error",
      logger: "shree-cms-server",
      message,
      tags: {
        route: context?.route || "unknown",
        action: context?.action || "unknown",
      },
      extra: {
        ...safeExtra,
        stackPreview: stack ? stack.split("\n").slice(0, 6).join("\n") : undefined,
      },
    });

    await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=shree-cms/1.0`,
      },
      body: `${header}\n${itemHeader}\n${eventBody}`,
    });
  } catch {
    // Ignore telemetry network errors
  }
}

