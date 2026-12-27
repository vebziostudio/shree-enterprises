export const DEFAULT_WHATSAPP_DIGITS = "917875359705";

export function buildWhatsAppUrl(message: string, digits: string = DEFAULT_WHATSAPP_DIGITS): string {
  const cleanDigits = digits.replace(/[^\d]/g, "") || DEFAULT_WHATSAPP_DIGITS;
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}`;
}

export function buildQuickQuoteWhatsAppMessage(params: {
  useCase: string;
  tier: string;
  brands: string[];
}): string {
  return [
    "Hello Shree Enterprises,",
    "I used the Quick Quote Finder on your website:",
    `• Use Case: ${params.useCase}`,
    `• Tier: ${params.tier}`,
    `• Preferred Brands: ${params.brands.join(", ")}`,
    "Please share current stock availability and latest pricing.",
  ].join("\n");
}

export function buildProductInquiryWhatsAppMessage(params: {
  itemName: string;
  category?: string;
  brand?: string;
}): string {
  const parts = ["Hello Shree Enterprises,", `I would like to inquire about ${params.itemName}.`];
  if (params.brand) parts.push(`Brand: ${params.brand}`);
  if (params.category) parts.push(`Category: ${params.category}`);
  parts.push("Please share availability and latest pricing.");
  return parts.join("\n");
}

