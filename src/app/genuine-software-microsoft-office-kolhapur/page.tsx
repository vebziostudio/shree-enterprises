import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import { getCategoryPageData } from "@/lib/category-page-helper";
import { CategoryPageTemplate } from "@/components/pages/CategoryPageTemplate";
import { readCmsState } from "@/lib/db";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const state = await readCmsState();
  const override = state.pageSeo.find(
    (p) => p.routePath === "/genuine-software-microsoft-office-kolhapur"
  );
  return buildPageMetadata({
    title:
      override?.seoTitle || "Genuine Microsoft & AVG Software | Shree Enterprises",
    description:
      override?.metaDescription ||
      "Buy genuine Microsoft Windows, Microsoft Office suites, and AVG antivirus software licences for homes, clinics, and commercial offices in Kolhapur today.",
    path: "/genuine-software-microsoft-office-kolhapur",
  });
}

export default async function GenuineSoftwarePage() {
  const { state, category, brands, products, faqs } = await getCategoryPageData(
    "genuine-software-microsoft-office-kolhapur",
    [
      {
        question: "Is Microsoft Office genuine software available in Kolhapur?",
        answer:
          "Yes. Shree Enterprises in Rajarampuri supplies authentic Microsoft Windows operating system keys and Microsoft Office / Microsoft 365 licenses for students, home users, and offices.",
      },
      {
        question: "Are you an authorized AVG antivirus reseller in Kolhapur?",
        answer:
          "Yes. Shree Enterprises is an official AVG Authorized Reseller providing single-PC licenses and multi-device business antivirus renewals.",
      },
    ]
  );

  return (
    <CategoryPageTemplate
      category={category}
      questionH2="Is Microsoft Office and AVG antivirus genuine software available in Kolhapur?"
      brands={brands}
      products={products}
      faqs={faqs}
      shopCard={state.shopCard}
      allBrands={state.brands}
      settings={state.settings}
    />
  );
}

