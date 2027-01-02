import { z } from "zod";
import { isValidIndianPhone } from "./validators";
import { ALL_PERMISSIONS } from "./rbac";

const safeUrlOrRelative = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (v) =>
      v === "" ||
      v.startsWith("/") ||
      /^https:\/\//i.test(v) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(v),
    "URL must be a safe relative path or HTTPS URL."
  );

const safeHttpsUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || /^https:\/\//i.test(v), "Must be an HTTPS URL.");

const permissionEnum = z.enum(ALL_PERMISSIONS as [string, ...string[]]);

export const loginRequestSchema = z
  .object({
    email: z.string().trim().email("Valid email required.").max(120),
    password: z.string().min(1, "Password is required.").max(128),
    totpCode: z.string().trim().max(24).optional(),
    recoveryCode: z.string().trim().max(24).optional(),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z.string().trim().email("Valid email required.").max(120),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16).max(200),
    newPassword: z.string().min(12).max(128),
  })
  .strict();

export const totpActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("setup") }).strict(),
  z
    .object({
      action: z.literal("enable"),
      code: z.string().trim().regex(/^\d{6}$/, "6-digit authenticator code required."),
    })
    .strict(),
  z.object({ action: z.literal("regenerate_recovery") }).strict(),
]);

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(12).max(128),
  })
  .strict();

export const heroMediaCreateSchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    mediaType: z.enum(["image", "video"]).default("image"),
    desktopUrl: safeUrlOrRelative.refine((v) => v.length > 0, "Desktop media URL is required."),
    mobileUrl: safeUrlOrRelative.nullable().optional(),
    posterUrl: safeUrlOrRelative.optional(),
    variants: z
      .object({
        webp: safeUrlOrRelative.optional(),
        avif: safeUrlOrRelative.optional(),
        mobileWebp: safeUrlOrRelative.optional(),
        thumbnailWebp: safeUrlOrRelative.optional(),
      })
      .strict()
      .optional(),
    mimeType: z.string().trim().max(80).optional(),
    fileSizeBytes: z.number().int().min(0).max(50_000_000).optional(),
    width: z.number().int().min(0).max(10_000).optional(),
    height: z.number().int().min(0).max(10_000).optional(),
    altText: z.string().trim().min(2, "Alt text is required.").max(260),
    accessibilityCaption: z.string().trim().max(320).optional(),
    seasonTag: z.string().trim().min(1).max(60).default("Default"),
    startDate: z.string().trim().max(40).nullable().optional(),
    endDate: z.string().trim().max(40).nullable().optional(),
    displayDurationMs: z.number().int().min(3000).max(30000).default(6500),
    videoMuted: z.boolean().default(true),
    videoLoop: z.boolean().default(true),
    transitionStyle: z.enum(["fade", "ken_burns", "slide"]).default("ken_burns"),
    focalPointDesktop: z.string().trim().max(40).default("center center"),
    focalPointMobile: z.string().trim().max(40).default("center center"),
    overlayColor: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, "Overlay color must be a valid 6-digit hex code.")
      .default("#0b1220"),
    overlayOpacity: z.number().int().min(0).max(85).default(25),
    isActive: z.boolean().default(true),
    status: z.enum(["draft", "published"]).default("draft"),
  })
  .strict();

export const heroMediaPutSchema = z.union([
  z.object({ reorderIds: z.array(z.string().trim().min(1).max(80)).min(1).max(100) }).strict(),
  z
    .object({
      restoreId: z.string().trim().min(1).max(80),
    })
    .strict(),
  z
    .object({
      item: z
        .object({
          id: z.string().trim().min(1).max(80),
          title: z.string().trim().min(2).max(120).optional(),
          altText: z.string().trim().min(2).max(260).optional(),
          accessibilityCaption: z.string().trim().max(320).optional(),
          seasonTag: z.string().trim().min(1).max(60).optional(),
          startDate: z.string().trim().max(40).nullable().optional(),
          endDate: z.string().trim().max(40).nullable().optional(),
          displayDurationMs: z.number().int().min(3000).max(30000).optional(),
          videoMuted: z.boolean().optional(),
          videoLoop: z.boolean().optional(),
          transitionStyle: z.enum(["fade", "ken_burns", "slide"]).optional(),
          focalPointDesktop: z.string().trim().max(40).optional(),
          focalPointMobile: z.string().trim().max(40).optional(),
          overlayColor: z
            .string()
            .trim()
            .regex(/^#[0-9a-fA-F]{6}$/, "Overlay color must be a valid 6-digit hex code.")
            .optional(),
          overlayOpacity: z.number().int().min(0).max(85).optional(),
          isActive: z.boolean().optional(),
          status: z.enum(["draft", "published"]).optional(),
        })
        .strict(),
    })
    .strict(),
]);

const openingHourRowSchema = z
  .object({
    day: z.enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]),
    open: z.string().trim().regex(/^\d{2}:\d{2}$/),
    close: z.string().trim().regex(/^\d{2}:\d{2}$/),
    closed: z.boolean(),
  })
  .strict();

export const shopCardUpdateSchema = z
  .object({
    businessName: z.string().trim().min(2).max(120),
    ownerName: z.string().trim().min(2).max(100),
    ownerTitle: z.string().trim().min(2).max(80),
    tagline: z.string().trim().min(4).max(220),
    shortBio: z.string().trim().min(10).max(500),
    phoneDisplay: z.string().trim().refine(isValidIndianPhone, "Enter a valid 10-digit Indian mobile number."),
    phoneE164: z.string().trim().refine(isValidIndianPhone, "Enter a valid E.164 Indian mobile number."),
    whatsappDisplay: z.string().trim().refine(isValidIndianPhone, "Enter a valid 10-digit WhatsApp mobile number."),
    whatsappDigits: z.string().trim().refine(isValidIndianPhone, "Enter valid WhatsApp digits."),
    email: z.string().trim().email("Enter a valid business email.").max(120),
    websiteUrl: safeHttpsUrl.refine((v) => v.length > 0, "Website URL must use HTTPS."),
    streetAddress: z.string().trim().min(5).max(200),
    locality: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    postalCode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit Indian PIN code."),
    country: z.string().trim().min(2).max(10),
    googleMapsUrl: safeHttpsUrl,
    googleMapsEmbedUrl: safeHttpsUrl,
    geoLat: z.number().min(-90).max(90),
    geoLng: z.number().min(-180).max(180),
    openingHours: z.array(openingHourRowSchema).length(7).nullable(),
    openingHoursNote: z.string().trim().max(260),
    themePrimaryColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
    themeAccentColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
    themeSurfaceColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
    qrDefaultMode: z.enum(["vcard", "whatsapp", "website"]),
  })
  .strict();

export const trustBadgeCreateSchema = z
  .object({
    label: z.string().trim().min(2).max(100),
    slug: z.string().trim().max(100).optional(),
    brandSlug: z.string().trim().max(80).nullable().optional(),
    issuer: z.string().trim().max(120).optional().default(""),
    validUntil: z.string().trim().max(40).nullable().optional(),
    certificateDocumentUrl: safeUrlOrRelative.nullable().optional(),
    isVerified: z.boolean().optional().default(false),
  })
  .strict();

export const trustBadgeUpdateSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    restore: z.boolean().optional(),
    label: z.string().trim().min(2).max(100).optional(),
    brandSlug: z.string().trim().max(80).nullable().optional(),
    issuer: z.string().trim().max(120).optional(),
    validUntil: z.string().trim().max(40).nullable().optional(),
    certificateDocumentUrl: safeUrlOrRelative.nullable().optional(),
    isVerified: z.boolean().optional(),
  })
  .strict();

const categoryEnum = z.enum(["computers", "hardware", "networking", "software"]);
const stockEnum = z.enum(["in_stock", "limited", "on_order", "out_of_stock"]);

export const productCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(140),
    slug: z.string().trim().max(140).optional(),
    brandSlug: z.string().trim().min(1).max(80),
    categoryId: categoryEnum,
    shortDescription: z.string().trim().min(4).max(260),
    fullDescription: z.string().trim().max(3000).optional(),
    specs: z.record(z.string().trim().max(80), z.string().trim().max(240)).optional(),
    useCases: z.array(z.string().trim().max(80)).max(12).optional(),
    pricingMode: z.enum(["call_for_price", "range", "fixed"]).default("call_for_price"),
    priceInr: z.number().min(0).max(50_000_000).nullable().optional(),
    priceMaxInr: z.number().min(0).max(50_000_000).nullable().optional(),
    stockStatus: stockEnum.default("in_stock"),
    imageUrl: safeUrlOrRelative.optional(),
    altText: z.string().trim().max(260).optional(),
    seoTitle: z.string().trim().max(80).optional(),
    seoDescription: z.string().trim().max(180).optional(),
    linkedPagePaths: z.array(z.string().trim().max(160)).max(10).optional(),
    isFeatured: z.boolean().default(true),
    isActive: z.boolean().default(true),
  })
  .strict();

export const catalogPutSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("product"),
      data: productCreateSchema.partial().extend({
        id: z.string().trim().min(1).max(80),
        restore: z.boolean().optional(),
      }).strict(),
    })
    .strict(),
  z
    .object({
      type: z.literal("product_bulk"),
      data: z
        .object({
          ids: z.array(z.string().trim().min(1).max(80)).min(1).max(100),
          action: z.enum([
            "change_category",
            "change_stock",
            "archive",
            "activate",
            "regenerate_seo",
          ]),
          categoryId: categoryEnum.optional(),
          stockStatus: stockEnum.optional(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      type: z.literal("brand"),
      data: z
        .object({
          id: z.string().trim().min(1).max(80),
          badge: z.string().trim().max(80).nullable().optional(),
          isAuthorizationVerified: z.boolean().optional(),
          certificateDocumentUrl: safeUrlOrRelative.nullable().optional(),
          tagline: z.string().trim().max(140).optional(),
          description: z.string().trim().max(1200).optional(),
          warrantyNote: z.string().trim().max(400).optional(),
          isActive: z.boolean().optional(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      type: z.literal("product_dedupe"),
    })
    .strict(),
  z
    .object({
      type: z.literal("category"),
      data: z
        .object({
          id: categoryEnum,
          name: z.string().trim().min(2).max(100).optional(),
          headline: z.string().trim().max(180).optional(),
          summary: z.string().trim().max(400).optional(),
          isActive: z.boolean().optional(),
        })
        .strict(),
    })
    .strict(),
]);

export const galleryCreateSchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    caption: z.string().trim().min(2).max(300),
    altText: z.string().trim().max(260).optional(),
    category: z.enum(["computers", "laptops", "hardware", "networking", "software"]),
    imageUrl: safeUrlOrRelative.refine((v) => v.length > 0),
    thumbnailUrl: safeUrlOrRelative.optional(),
    isFeatured: z.boolean().default(false),
    fileSizeBytes: z.number().int().min(0).max(50_000_000).optional(),
    width: z.number().int().min(1).max(12000).optional(),
    height: z.number().int().min(1).max(12000).optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const galleryPutSchema = z.union([
  z.object({ reorderIds: z.array(z.string().trim().min(1).max(80)).min(1).max(200) }).strict(),
  z.object({ restoreId: z.string().trim().min(1).max(80) }).strict(),
  z
    .object({
      item: z
        .object({
          id: z.string().trim().min(1).max(80),
          title: z.string().trim().min(2).max(120).optional(),
          caption: z.string().trim().min(2).max(300).optional(),
          altText: z.string().trim().max(260).optional(),
          category: z.enum(["computers", "laptops", "hardware", "networking", "software"]).optional(),
          isFeatured: z.boolean().optional(),
          isActive: z.boolean().optional(),
        })
        .strict(),
    })
    .strict(),
]);

export const faqCreateSchema = z
  .object({
    question: z.string().trim().min(8).max(260),
    answer: z.string().trim().min(12).max(2000),
    pageScope: z.string().trim().min(1).max(80).default("home"),
    isSpeakable: z.boolean().default(true),
    isActive: z.boolean().default(true),
  })
  .strict();

export const faqPutSchema = z.union([
  z.object({ reorderIds: z.array(z.string().trim().min(1).max(80)).min(1).max(200) }).strict(),
  z.object({ restoreId: z.string().trim().min(1).max(80) }).strict(),
  z
    .object({
      faq: z
        .object({
          id: z.string().trim().min(1).max(80),
          question: z.string().trim().min(8).max(260).optional(),
          answer: z.string().trim().min(12).max(2000).optional(),
          pageScope: z.string().trim().min(1).max(80).optional(),
          isSpeakable: z.boolean().optional(),
          isActive: z.boolean().optional(),
        })
        .strict(),
    })
    .strict(),
]);

export const leadPatchSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    status: z.enum(["new", "contacted", "quoted", "closed", "spam"]).optional(),
    assignedToUserId: z.string().trim().max(80).nullable().optional(),
    internalNotes: z.string().trim().max(2000).optional(),
    blockSender: z.boolean().optional(),
    restore: z.boolean().optional(),
  })
  .strict();

export const leadRevealSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
  })
  .strict();

export const settingsPutSchema = z
  .object({
    settings: z
      .object({
        trustCounters: z
          .array(
            z
              .object({
                id: z.enum(["years", "products", "brands", "customers"]),
                label: z.string().trim().min(2).max(80),
                value: z.number().int().min(0).max(10_000_000).nullable(),
                suffix: z.string().trim().max(12),
                isVerified: z.boolean(),
              })
              .strict()
          )
          .max(6)
          .optional(),
        holidayClosures: z
          .array(
            z
              .object({
                date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
                label: z.string().trim().min(2).max(80),
                note: z.string().trim().max(160).optional(),
              })
              .strict()
          )
          .max(60)
          .optional(),
        socialLinks: z
          .object({
            instagram: safeHttpsUrl,
            facebook: safeHttpsUrl,
            linkedin: safeHttpsUrl,
            youtube: safeHttpsUrl,
          })
          .strict()
          .optional(),
        googleBusinessProfileUrl: safeHttpsUrl.nullable().optional(),
        googleReviewCount: z.number().int().min(0).max(1_000_000).nullable().optional(),
        googleReviewRating: z.number().min(1).max(5).nullable().optional(),
        warrantyPolicyText: z.string().trim().max(1000).optional(),
        pricingPolicyText: z.string().trim().max(1000).optional(),
        whatsappAutoReplyTemplate: z.string().trim().max(600).optional(),
        notificationRecipients: z.array(z.string().trim().email().max(120)).max(10).optional(),
        adminIpAllowlist: z.array(z.string().trim().max(64)).max(50).optional(),
        leadRetentionMonths: z.number().int().min(1).max(60).optional(),
        alertWebhookUrl: safeHttpsUrl.optional(),
      })
      .strict()
      .optional(),
    pageSeo: z
      .array(
        z
          .object({
            routePath: z.string().trim().min(1).max(160),
            seoTitle: z.string().trim().min(10).max(100),
            metaDescription: z.string().trim().min(20).max(240),
            h1Override: z.string().trim().max(160).nullable(),
            ogImageUrl: safeUrlOrRelative.nullable(),
            updatedAt: z.string().trim().max(40).optional(),
          })
          .strict()
      )
      .max(50)
      .optional(),
    announcements: z
      .array(
        z
          .object({
            id: z.string().trim().min(1).max(80),
            title: z.string().trim().min(2).max(100),
            message: z.string().trim().min(2).max(400),
            ctaLabel: z.string().trim().max(60),
            ctaHref: safeUrlOrRelative,
            displayType: z.enum(["banner", "popup"]),
            startDate: z.string().trim().max(40).nullable(),
            endDate: z.string().trim().max(40).nullable(),
            isActive: z.boolean(),
          })
          .strict()
      )
      .max(20)
      .optional(),
    newUser: z
      .object({
        email: z.string().trim().email().max(120),
        name: z.string().trim().min(2).max(100),
        password: z.string().min(12).max(128),
        role: z.enum(["owner", "editor", "content_viewer", "lead_handler"]),
        customPermissions: z.array(permissionEnum).nullable().optional(),
      })
      .strict()
      .optional(),
    updateUser: z
      .object({
        id: z.string().trim().min(1).max(80),
        role: z.enum(["owner", "editor", "content_viewer", "lead_handler"]).optional(),
        customPermissions: z.array(permissionEnum).nullable().optional(),
        isActive: z.boolean().optional(),
        unlock: z.boolean().optional(),
        revokeSessions: z.boolean().optional(),
        remove: z.boolean().optional(),
      })
      .strict()
      .optional(),
    rotateEncryptionKey: z.boolean().optional(),
  })
  .strict();

