export interface SecurityAlertEvent {
  type:
    | "failed_logins"
    | "new_admin_user"
    | "role_change"
    | "new_device_login"
    | "bulk_export"
    | "high_upload_volume"
    | "unhandled_error";
  severity: "warning" | "critical";
  actorEmail?: string;
  ipAddress?: string;
  userAgent?: string;
  details: string;
  recipients?: string[];
}

export async function emitSecurityAlert(
  event: SecurityAlertEvent,
  customWebhookUrl?: string
) {
  const payload = {
    service: "shree-enterprises-web",
    timestamp: new Date().toISOString(),
    ...event,
  };

  console.warn("[SECURITY_ALERT]", JSON.stringify(payload));

  const webhook = (customWebhookUrl || process.env.ALERT_WEBHOOK_URL || "").trim();
  if (webhook && /^https:\/\//i.test(webhook)) {
    try {
      await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // Never block flow on alert delivery failure
    }
  }

  // Optional Resend email delivery when configured in server secrets manager
  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  const fromEmail = (process.env.ALERT_FROM_EMAIL || "").trim();
  const ownerEmail = (
    event.recipients?.[0] ||
    process.env.OWNER_ALERT_EMAIL ||
    process.env.ADMIN_SEED_EMAIL ||
    ""
  ).trim();

  if (resendKey && fromEmail && ownerEmail) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: event.recipients?.length ? event.recipients : [ownerEmail],
          subject: `[Shree CMS Security ${event.severity.toUpperCase()}] ${event.type}`,
          text: `${event.details}\n\nActor: ${event.actorEmail || "N/A"}\nIP: ${event.ipAddress || "N/A"}\nTime: ${payload.timestamp}`,
        }),
      });
    } catch {
      // Never block request on email alert transport error
    }
  }
}
