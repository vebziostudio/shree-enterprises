import QRCode from "qrcode";
import { ShopCardManager } from "@/components/admin/ShopCardManager";
import { readCmsState } from "@/lib/db";
import { requirePortalSession } from "@/lib/portal-guard";

export const dynamic = "force-dynamic";

export default async function PortalShopCardPage() {
  const { session, basePath } = await requirePortalSession(
    ["owner", "editor", "content_viewer"],
    "shop_card:read"
  );
  const state = await readCmsState();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.shreeenterpriseskop.com").replace(/\/+$/, "");
  const qrDataUrl = await QRCode.toDataURL(
    `${siteUrl}/#shop-card`,
    { width: 160, margin: 1 }
  );

  return (
    <ShopCardManager
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      initialCard={state.shopCard}
      qrDataUrl={qrDataUrl}
      holidayClosures={state.settings.holidayClosures}
    />
  );
}

