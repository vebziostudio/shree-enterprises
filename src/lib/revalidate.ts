import { revalidatePath } from "next/cache";

export function revalidatePublicSite() {
  const paths = [
    "/",
    "/computers-laptops-kolhapur",
    "/computer-hardware-peripherals-kolhapur",
    "/networking-wifi-lan-kolhapur",
    "/genuine-software-microsoft-office-kolhapur",
    "/services/bulk-quotes-schools-offices-clinics",
    "/about",
    "/contact",
    "/gallery",
    "/faq",
    "/blog",
    "/sitemap.xml",
    "/llms.txt",
  ];
  for (const p of paths) {
    try {
      revalidatePath(p);
    } catch {
      // ignore if outside request context
    }
  }
  try {
    revalidatePath("/brands/[slug]", "page");
    revalidatePath("/areas/[locality]", "page");
  } catch {
    // ignore
  }
}

