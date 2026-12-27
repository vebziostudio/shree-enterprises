import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdminSession } from "@/lib/auth";
import { getAdminRoutePath } from "@/lib/constants";
import { hasPermission } from "@/lib/rbac";
import { readCmsState } from "@/lib/db";
import { resolveDecryptedLeadText } from "@/app/api/admin/leads/route";

export async function GET(req: NextRequest) {
  const session = await getCurrentAdminSession({ touchActivity: false });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const basePath = getAdminRoutePath().replace(/\/$/, "");
  const state = await readCmsState();
  const results: Array<{
    type: string;
    title: string;
    subtitle: string;
    href: string;
  }> = [];

  if (hasPermission(session.role, "catalog:read", session.customPermissions)) {
    for (const p of state.products) {
      if (p.deletedAt) continue;
      if (`${p.name} ${p.brandSlug} ${p.shortDescription}`.toLowerCase().includes(q)) {
        results.push({
          type: "Product",
          title: p.name,
          subtitle: `${p.brandSlug.toUpperCase()} · ${p.stockStatus}`,
          href: `${basePath}/catalog`,
        });
      }
    }
  }

  if (hasPermission(session.role, "faqs:read", session.customPermissions)) {
    for (const f of state.faqs) {
      if (f.deletedAt) continue;
      if (`${f.question} ${f.answer}`.toLowerCase().includes(q)) {
        results.push({
          type: "FAQ",
          title: f.question,
          subtitle: f.answer.slice(0, 80),
          href: `${basePath}/faqs`,
        });
      }
    }
  }

  if (hasPermission(session.role, "hero:read", session.customPermissions)) {
    for (const h of state.heroMedia) {
      if (h.deletedAt) continue;
      if (`${h.title} ${h.seasonTag} ${h.altText}`.toLowerCase().includes(q)) {
        results.push({
          type: "Hero Media",
          title: h.title,
          subtitle: `${h.mediaType} · ${h.seasonTag} · ${h.status}`,
          href: `${basePath}/hero-media`,
        });
      }
    }
  }

  if (hasPermission(session.role, "gallery:read", session.customPermissions)) {
    for (const g of state.gallery) {
      if (g.deletedAt) continue;
      if (`${g.title} ${g.caption} ${g.category}`.toLowerCase().includes(q)) {
        results.push({
          type: "Gallery",
          title: g.title,
          subtitle: `${g.category} · ${g.caption.slice(0, 60)}`,
          href: `${basePath}/gallery`,
        });
      }
    }
  }

  if (hasPermission(session.role, "leads:read", session.customPermissions)) {
    for (const l of state.leads) {
      if (l.deletedAt) continue;
      const name = resolveDecryptedLeadText(l, "name");
      const msg = resolveDecryptedLeadText(l, "message");
      if (`${name} ${msg} ${l.category || ""} ${l.phoneMasked}`.toLowerCase().includes(q)) {
        results.push({
          type: "Inquiry",
          title: `${name} (${l.phoneMasked})`,
          subtitle: `${l.status.toUpperCase()} · ${msg.slice(0, 60)}`,
          href: `${basePath}/leads`,
        });
      }
    }
  }

  return NextResponse.json({ results: results.slice(0, 15) });
}

