import { CatalogManager } from "@/components/admin/CatalogManager";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { requirePortalSession } from "@/lib/portal-guard";
import { purgeExpiredRecycleBinProducts } from "@/lib/product-dedupe";
import { refreshSignedMediaUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function PortalCatalogPage() {
  const { session, basePath } = await requirePortalSession(
    ["owner", "editor", "content_viewer"],
    "catalog:read"
  );

  // Automatically permanently purge Recycle Bin items older than 30 days on load
  const preState = await readCmsState();
  const { purged } = purgeExpiredRecycleBinProducts(preState.products);
  if (purged.length > 0) {
    await mutateCmsState((draft) => {
      const check = purgeExpiredRecycleBinProducts(draft.products);
      if (check.purged.length > 0) {
        draft.products = check.kept;
        appendAuditLog(draft, {
          actorUserId: session.userId,
          actorEmail: session.email,
          action: "delete",
          entityType: "product_bulk",
          entityId: "recycle_bin_purge",
          summary: `Auto-deleted ${check.purged.length} product(s) from Recycle Bin after 30 days`,
          ipAddress: "server",
          userAgent: "portal-catalog-load",
          outcome: "success",
        });
      }
    });
  }

  const state = await readCmsState();
  const mappedProducts = state.products.map((p) => ({
    ...p,
    imageUrl: refreshSignedMediaUrl(p.imageUrl),
  }));

  return (
    <CatalogManager
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      initialCategories={state.categories}
      initialBrands={state.brands.filter((b) => !b.deletedAt)}
      initialProducts={mappedProducts.filter((p) => !p.deletedAt)}
      initialArchivedProducts={mappedProducts.filter((p) => Boolean(p.deletedAt))}
    />
  );
}
