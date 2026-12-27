import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import { getCategoryPageData } from "@/lib/category-page-helper";
import { CategoryPageTemplate } from "@/components/pages/CategoryPageTemplate";
import { readCmsState } from "@/lib/db";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const state = await readCmsState();
  const override = state.pageSeo.find((p) => p.routePath === "/computers-laptops-kolhapur");
  return buildPageMetadata({
    title:
      override?.seoTitle || "Buy Desktops & Laptops in Kolhapur | Shree Enterprises",
    description:
      override?.metaDescription ||
      "Buy genuine Dell, HP, Lenovo, and Compaq laptops and Tally/GST office desktops in 3rd Lane, Rajarampuri, Kolhapur with warranty support. Call +91 8446081010.",
    path: "/computers-laptops-kolhapur",
  });
}

export default async function ComputersLaptopsPage() {
  const { state, category, brands, products, faqs } = await getCategoryPageData(
    "computers-laptops-kolhapur",
    [
      {
        question: "Where can I buy genuine Dell, HP, or Lenovo laptops in Kolhapur?",
        answer:
          "Shree Enterprises at 3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur deals in genuine Dell, HP, Lenovo, and Compaq laptops and desktops with direct guidance from Business Head Amit Gadgil.",
      },
      {
        question: "Can I order desktop PCs configured for Tally Prime and GST billing?",
        answer:
          "Yes. We configure reliable Intel desktop towers and business laptops prepped for Tally, GST invoicing, and daily office workloads, paired with BenQ displays and genuine Microsoft Windows.",
      },
    ]
  );

  return (
    <CategoryPageTemplate
      category={category}
      questionH2="Where can I buy a laptop or desktop computer in Kolhapur?"
      brands={brands}
      products={products}
      faqs={faqs}
      shopCard={state.shopCard}
      allBrands={state.brands}
      settings={state.settings}
    />
  );
}

