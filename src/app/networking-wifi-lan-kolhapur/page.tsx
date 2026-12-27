import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import { getCategoryPageData } from "@/lib/category-page-helper";
import { CategoryPageTemplate } from "@/components/pages/CategoryPageTemplate";
import { readCmsState } from "@/lib/db";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const state = await readCmsState();
  const override = state.pageSeo.find((p) => p.routePath === "/networking-wifi-lan-kolhapur");
  return buildPageMetadata({
    title:
      override?.seoTitle || "Wi-Fi Routers & Office LAN Switches | Shree Kolhapur",
    description:
      override?.metaDescription ||
      "Get genuine D-Link dual-band Wi-Fi routers and Cisco Systems gigabit Ethernet switches for homes, clinics, schools, and offices in Rajarampuri, Kolhapur.",
    path: "/networking-wifi-lan-kolhapur",
  });
}

export default async function NetworkingWifiLanPage() {
  const { state, category, brands, products, faqs } = await getCategoryPageData(
    "networking-wifi-lan-kolhapur",
    [
      {
        question: "Do you sell Cisco Systems and D-Link routers and switches in Kolhapur?",
        answer:
          "Yes. Shree Enterprises supplies genuine D-Link home/office Wi-Fi routers, desktop gigabit switches, and Cisco Systems commercial networking gear in Rajarampuri, Kolhapur.",
      },
      {
        question: "Can offices and coaching classes get multi-port LAN hardware recommendations?",
        answer:
          "Yes. Share your room count or desk count on WhatsApp (+91 7875359705) and Amit Gadgil will recommend the appropriate switch ports and router coverage.",
      },
    ]
  );

  return (
    <CategoryPageTemplate
      category={category}
      questionH2="Where can Kolhapur offices buy reliable Wi-Fi routers and LAN switches?"
      brands={brands}
      products={products}
      faqs={faqs}
      shopCard={state.shopCard}
      allBrands={state.brands}
      settings={state.settings}
    />
  );
}

