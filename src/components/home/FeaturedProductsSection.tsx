import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { CategoryRecord, ProductRecord } from "@/lib/types";
import { toHeadingId } from "@/lib/sanitize";
import { buildProductInquiryWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

export function FeaturedProductsSection({
  products,
  categories,
  whatsappDigits,
}: {
  products: ProductRecord[];
  categories: CategoryRecord[];
  whatsappDigits: string;
}) {
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const visibleProducts = products
    .filter((p) => p.isActive && !p.deletedAt && p.isFeatured)
    .sort((a, b) => {
      const timeDiff = Date.parse(b.updatedAt || "") - Date.parse(a.updatedAt || "");
      if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
      return a.sortOrder - b.sortOrder;
    })
    .slice(0, 6);

  if (visibleProducts.length === 0) return null;

  return (
    <section
      id="products"
      aria-labelledby="products-heading"
      className="border-t border-slate-200/80 bg-white py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c62828]">
            Store Product Lineup
          </p>
          <h2
            id="products-heading"
            className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
          >
            In-Stock Computers, Parts &amp; Software Picks
          </h2>
          <p className="mt-2 text-base text-slate-600">
            Browse top store systems added from our catalog. Message us on WhatsApp to confirm live
            Kolhapur stock.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((prod) => {
            const cat = categoryById.get(prod.categoryId);
            const priceLabel =
              prod.pricingMode === "call_for_price" || prod.priceInr === null
                ? "Call / WhatsApp for price"
                : `Rs. ${prod.priceInr.toLocaleString("en-IN")}`;
            const stockLabel =
              prod.stockStatus === "on_order"
                ? "Call to check"
                : prod.stockStatus === "limited"
                  ? "Limited"
                  : prod.stockStatus === "out_of_stock"
                    ? "Out of stock"
                    : "In stock";
            const waHref = buildWhatsAppUrl(
              buildProductInquiryWhatsAppMessage({
                itemName: prod.name,
                brand: prod.brandSlug,
                category: cat?.name || prod.categoryId,
              }),
              whatsappDigits
            );

            return (
              <article
                key={prod.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[var(--bg-primary)] shadow-xs transition-shadow hover:shadow-md"
              >
                <Link
                  href={cat ? `/${cat.slug}` : `/brands/${prod.brandSlug.toLowerCase()}`}
                  aria-label={`View ${prod.name}`}
                  className="block aspect-[16/10] w-full overflow-hidden bg-slate-100"
                >
                  <img
                    src={prod.imageUrl || "/assets/media/desktop-computers.webp"}
                    alt={prod.altText || `${prod.name} at Shree Enterprises Kolhapur`}
                    width={640}
                    height={400}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </Link>
                <div className="flex-1 p-5 pb-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold uppercase tracking-wide text-[#991b1b]">
                      {prod.brandSlug}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                      {stockLabel}
                    </span>
                  </div>
                  <h3
                    id={toHeadingId(prod.name, "product")}
                    className="mt-2 font-display text-lg font-extrabold text-slate-900"
                  >
                    {prod.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {prod.shortDescription}
                  </p>
                </div>

                <div className="mx-5 mb-5 mt-3 flex items-center justify-between gap-3 border-t border-slate-200 pt-3">
                  <span className="text-sm font-extrabold text-slate-900">{priceLabel}</span>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#15803d] px-3.5 text-xs font-bold text-white hover:bg-[#166534]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Get Quote
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

