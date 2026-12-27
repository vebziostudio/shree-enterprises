import { z } from "zod";

export function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/[^\d]/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return `+91${digits.slice(2)}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  if (digits.length === 10) return `+91${digits}`;
  return input.trim();
}

export function isValidIndianPhone(input: string): boolean {
  const digits = input.replace(/[^\d]/g, "");
  const tenDigit =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;
  return /^[6-9]\d{9}$/.test(tenDigit);
}

export const leadSubmissionSchema = z
  .object({
    source: z
      .enum(["contact_form", "quick_quote_finder", "bulk_quote", "brand_inquiry", "whatsapp_click"])
      .default("contact_form"),
    name: z
      .string()
      .trim()
      .min(2, "Please enter your name (at least 2 characters).")
      .max(80, "Name must be 80 characters or fewer."),
    phone: z
      .string()
      .trim()
      .refine(
        isValidIndianPhone,
        "Enter a valid 10-digit Indian mobile number (starts with 6–9)."
      ),
    email: z
      .string()
      .trim()
      .max(120, "Email must be 120 characters or fewer.")
      .email("Enter a valid email address.")
      .or(z.literal(""))
      .default(""),
    useCase: z.string().trim().max(80).nullable().optional(),
    budgetTier: z.string().trim().max(80).nullable().optional(),
    category: z.string().trim().max(100).nullable().optional(),
    preferredBrand: z.string().trim().max(80).nullable().optional(),
    quantity: z.string().trim().max(40).nullable().optional(),
    message: z
      .string()
      .trim()
      .min(6, "Please share a few details about your requirement (minimum 6 characters).")
      .max(1000, "Message must be 1000 characters or fewer."),
    consentAccepted: z.literal(true, {
      error: "Please accept the Privacy Policy before submitting your contact details.",
    }),
    turnstileToken: z.string().max(4096).optional().default(""),
    formLoadedAt: z.number().optional(),
    pagePath: z.string().trim().max(200).default("/"),
    honeypot: z.string().max(0, "Invalid submission.").optional().default(""),
  })
  .strict();

export const deletionRequestSchema = z
  .object({
    contact: z
      .string()
      .trim()
      .min(5, "Enter the phone number or email used in your inquiry.")
      .max(120)
      .refine(
        (val) => isValidIndianPhone(val) || z.string().email().safeParse(val).success,
        "Enter a valid 10-digit Indian mobile number or email address."
      ),
    reason: z.string().trim().max(400).optional().default("DPDP Act 2023 deletion request"),
    turnstileToken: z.string().max(4096).optional().default(""),
    honeypot: z.string().max(0, "Invalid submission.").optional().default(""),
  })
  .strict();

export function extractZodFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] || "form");
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}
