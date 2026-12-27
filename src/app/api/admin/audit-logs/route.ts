import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { DEFAULT_PAGE_SIZE } from "@/lib/constants";

function csvCell(value: unknown): string {
  const str = String(value ?? "").replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  const format = req.nextUrl.searchParams.get("format") || "json";
  const auth = await requireApiAuth(
    req,
    format === "csv" ? "audit:export" : "audit:read"
  );
  if (!auth.ok) return auth.response;

  const state = await readCmsState();
  const action = req.nextUrl.searchParams.get("action") || "";
  const actor = (req.nextUrl.searchParams.get("actor") || "").trim().toLowerCase();
  const outcome = req.nextUrl.searchParams.get("outcome") || "";
  const from = req.nextUrl.searchParams.get("from") || "";
  const to = req.nextUrl.searchParams.get("to") || "";
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();

  const filtered = state.auditLogs.filter((log) => {
    if (action && log.action !== action) return false;
    if (actor && !log.actorEmail.toLowerCase().includes(actor)) return false;
    if (outcome && (log.outcome || "success") !== outcome) return false;
    if (from) {
      const fromMs = Date.parse(from);
      if (!Number.isNaN(fromMs) && Date.parse(log.createdAt) < fromMs) return false;
    }
    if (to) {
      const toMs = Date.parse(to) + 24 * 60 * 60 * 1000;
      if (!Number.isNaN(toMs) && Date.parse(log.createdAt) > toMs) return false;
    }
    if (q) {
      const hay = `${log.actorEmail} ${log.action} ${log.entityType} ${log.summary} ${log.ipAddress}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (format === "csv") {
    await mutateCmsState((draft) => {
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "export_csv",
        entityType: "audit_logs",
        entityId: "csv",
        summary: `Exported ${filtered.length} audit log entries to CSV`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    });

    const headers = [
      "Timestamp",
      "Actor Email",
      "Action",
      "Outcome",
      "Entity Type",
      "Entity ID",
      "IP Address",
      "User Agent",
      "Summary",
    ];
    const rows = filtered.map((log) =>
      [
        log.createdAt,
        log.actorEmail,
        log.action,
        log.outcome || "success",
        log.entityType,
        log.entityId,
        log.ipAddress,
        log.userAgent || "unknown",
        log.summary,
      ]
        .map(csvCell)
        .join(",")
    );
    const csv = [headers.map(csvCell).join(","), ...rows].join("\r\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="shree-audit-logs-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  }

  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(req.nextUrl.searchParams.get("pageSize") || DEFAULT_PAGE_SIZE) || DEFAULT_PAGE_SIZE)
  );
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return NextResponse.json({
    logs: filtered.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
  });
}

