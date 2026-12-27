import { CatalogManager } from "@/components/admin/CatalogManager";
import { readCmsState } from "@/lib/db";
import { requirePortalSession } from "@/lib/portal-guard";
import { refreshSignedMediaUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function PortalCatalogPage() {
  const { session, basePath } = await requirePortalSession(
    ["owner", "editor", "content_viewer"],
    "catalog:read"
  );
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
