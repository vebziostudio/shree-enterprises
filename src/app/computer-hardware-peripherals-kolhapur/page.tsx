import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import { getCategoryPageData } from "@/lib/category-page-helper";
import { CategoryPageTemplate } from "@/components/pages/CategoryPageTemplate";
import { readCmsState } from "@/lib/db";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const state = await readCmsState();
  const override = state.pageSeo.find(
    (p) => p.routePath === "/computer-hardware-peripherals-kolhapur"
  );
  return buildPageMetadata({
    title:
      override?.seoTitle || "PC Hardware & Peripherals Kolhapur | Shree Enterprises",
    description:
      override?.metaDescription ||
      "Shop genuine Intel processors, DDR RAM, NVMe SSD upgrades, BenQ eye-care monitors, Logitech keyboards/mice, and Creative speakers in Rajarampuri, Kolhapur.",
    path: "/computer-hardware-peripherals-kolhapur",
  });
}

export default async function HardwarePeripheralsPage() {
  const { state, category, brands, products, faqs } = await getCategoryPageData(
    "computer-hardware-peripherals-kolhapur",
    [
      {
        question: "Are genuine Intel processors, RAM, and SSD upgrades available in Rajarampuri?",
        answer:
          "Yes. Shree Enterprises stocks and sources genuine Intel Core processors, DDR memory upgrades, and NVMe/SATA SSDs to speed up existing student laptops and office desktop systems.",
      },
      {
        question: "Which monitor and peripheral brands do you supply?",
        answer:
          "We deal with BenQ monitors, Dell displays, Logitech keyboards, mice, webcams, and Creative desktop speakers with official manufacturer warranty coverage.",
      },
    ]
  );

  return (
    <CategoryPageTemplate
      category={category}
      questionH2="Where can I get genuine PC parts, monitors, and peripherals in Kolhapur?"
      brands={brands}
      products={products}
      faqs={faqs}
      shopCard={state.shopCard}
      allBrands={state.brands}
      settings={state.settings}
    />
  );
}

