import { readCmsState } from "@/lib/db";
import { refreshSignedMediaUrl } from "@/lib/storage";
import type { CategorySlug, FaqItem } from "@/lib/types";

export async function getCategoryPageData(
  slug: CategorySlug,
  defaultFaqs: Array<{ question: string; answer: string }>
) {
  const state = await readCmsState();
  const category = state.categories.find((c) => c.slug === slug)!;
  const brands = state.brands.filter(
    (b) => b.isActive && !b.deletedAt && b.categories.includes(category.id)
  );
  const products = state.products
    .filter((p) => p.isActive && !p.deletedAt && p.categoryId === category.id)
    .sort((a, b) => {
      const timeDiff = Date.parse(b.updatedAt || "") - Date.parse(a.updatedAt || "");
      if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
      return a.sortOrder - b.sortOrder;
    })
    .map((p) => ({
      ...p,
      imageUrl: refreshSignedMediaUrl(p.imageUrl),
    }));
  const cmsFaqs = state.faqs.filter(
    (f) => f.isActive && f.pageScope === category.id
  );

  const faqs: FaqItem[] =
    cmsFaqs.length > 0
      ? cmsFaqs
      : defaultFaqs.map((d, i) => ({
          id: `${category.id}-faq-${i + 1}`,
          question: d.question,
          answer: d.answer,
          pageScope: category.id,
          isSpeakable: true,
          sortOrder: i + 1,
          isActive: true,
          updatedAt: new Date().toISOString(),
        }));

  return { state, category, brands, products, faqs };
}

