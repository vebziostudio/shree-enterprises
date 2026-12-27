export type UserRole = "owner" | "editor" | "content_viewer" | "lead_handler";

export type PermissionKey =
  | "dashboard:view"
  | "hero:read"
  | "hero:write"
  | "shop_card:read"
  | "shop_card:write"
  | "trust_badges:read"
  | "trust_badges:write_docs"
  | "trust_badges:verify"
  | "trust_badges:delete"
  | "catalog:read"
  | "catalog:write"
  | "catalog:verify_brand"
  | "gallery:read"
  | "gallery:write"
  | "faqs:read"
  | "faqs:write"
  | "leads:read"
  | "leads:update_status"
  | "leads:reveal_pii"
  | "leads:export"
  | "leads:delete"
  | "media:upload"
  | "settings:read"
  | "settings:write"
  | "users:manage"
  | "audit:read"
  | "audit:export";

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  customPermissions?: PermissionKey[] | null;
  passwordHash: string;
  totpEnabled: boolean;
  totpRequired: boolean;
  totpSecretEncrypted: string | null;
  pendingTotpSecretEncrypted?: string | null;
  lastTotpStep?: number | null;
  recoveryCodesHashes?: string[];
  passwordChangedAt: string;
  failedAttempts: number;
  lockedUntil: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  knownDeviceHashes?: string[];
  createdAt: string;
  deletedAt?: string | null;
}

export interface AdminSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  mfaVerified: boolean;
  ipAddress: string;
  userAgent: string;
  deviceLabel?: string;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  requestedIp: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export type HeroMediaType = "image" | "video";
export type HeroTransitionStyle = "fade" | "ken_burns" | "slide";
export type HeroStatus = "draft" | "published";

export type HeroSeasonTag =
  | "Default"
  | "Monsoon"
  | "Diwali"
  | "Back-to-School"
  | "Exam Season"
  | "New Year"
  | "Summer Sale"
  | (string & {});

export interface HeroMediaItem {
  id: string;
  title: string;
  mediaType: HeroMediaType;
  desktopUrl: string;
  mobileUrl: string | null;
  posterUrl: string;
  variants: {
    webp?: string;
    avif?: string;
    mobileWebp?: string;
    thumbnailWebp?: string;
  };
  mimeType: string;
  fileSizeBytes: number;
  width?: number;
  height?: number;
  altText: string;
  accessibilityCaption: string;
  seasonTag: HeroSeasonTag;
  startDate: string | null;
  endDate: string | null;
  displayDurationMs: number;
  videoMuted: boolean;
  videoLoop: boolean;
  transitionStyle: HeroTransitionStyle;
  focalPointDesktop: string;
  focalPointMobile: string;
  overlayColor?: string;
  overlayOpacity?: number;
  sortOrder: number;
  isActive: boolean;
  status: HeroStatus;
  deletedAt?: string | null;
  updatedAt: string;
}

export interface OpeningHourRow {
  day: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
  open: string;
  close: string;
  closed: boolean;
}

export interface ShopCardConfig {
  businessName: string;
  ownerName: string;
  ownerTitle: string;
  tagline: string;
  shortBio: string;
  phoneDisplay: string;
  phoneE164: string;
  whatsappDisplay: string;
  whatsappDigits: string;
  email: string;
  websiteUrl: string;
  streetAddress: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  googleMapsUrl: string;
  googleMapsEmbedUrl: string;
  geoLat: number;
  geoLng: number;
  openingHours: OpeningHourRow[] | null;
  openingHoursNote: string;
  themePrimaryColor: string;
  themeAccentColor: string;
  themeSurfaceColor: string;
  qrDefaultMode: "vcard" | "whatsapp" | "website";
  updatedAt: string;
}

export interface TrustBadgeItem {
  id: string;
  slug: string;
  label: string;
  brandSlug: string | null;
  isVerified: boolean;
  certificateDocumentUrl: string | null;
  issuer: string;
  validUntil: string | null;
  sortOrder: number;
  deletedAt?: string | null;
  updatedAt: string;
}

export type CategorySlug =
  | "computers-laptops-kolhapur"
  | "computer-hardware-peripherals-kolhapur"
  | "networking-wifi-lan-kolhapur"
  | "genuine-software-microsoft-office-kolhapur";

export type ShortCategoryId = "computers" | "hardware" | "networking" | "software";

export interface CategoryRecord {
  id: ShortCategoryId;
  slug: CategorySlug;
  name: string;
  headline: string;
  summary: string;
  aeoIntroAnswer: string;
  highlights: string[];
  iconName: "laptop" | "cpu" | "network" | "shield";
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  deletedAt?: string | null;
}

export interface BrandRecord {
  id: string;
  slug: string;
  name: string;
  badge: string | null;
  isAuthorizationVerified: boolean;
  certificateDocumentUrl: string | null;
  tagline: string;
  description: string;
  aeoIntroAnswer: string;
  logoUrl: string;
  categories: ShortCategoryId[];
  productTypes: string[];
  keywords: string[];
  warrantyNote: string;
  sortOrder: number;
  isActive: boolean;
  deletedAt?: string | null;
}

export type PricingMode = "call_for_price" | "range" | "fixed";
export type StockStatus = "in_stock" | "limited" | "on_order" | "out_of_stock";

export interface ProductRecord {
  id: string;
  slug: string;
  name: string;
  brandSlug: string;
  categoryId: ShortCategoryId;
  shortDescription: string;
  fullDescription: string;
  specs: Record<string, string>;
  useCases: string[];
  pricingMode: PricingMode;
  priceInr: number | null;
  priceMaxInr: number | null;
  stockStatus: StockStatus;
  imageUrl: string;
  altText: string;
  seoTitle?: string;
  seoDescription?: string;
  linkedPagePaths?: string[];
  isFeatured: boolean;
  sortOrder: number;
  isActive: boolean;
  deletedAt?: string | null;
  updatedAt: string;
}

export type GalleryCategory = "computers" | "laptops" | "hardware" | "networking" | "software";

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  altText: string;
  category: GalleryCategory;
  imageUrl: string;
  thumbnailUrl: string;
  isDemo: boolean;
  isFeatured?: boolean;
  fileSizeBytes?: number;
  width: number;
  height: number;
  sortOrder: number;
  isActive: boolean;
  deletedAt?: string | null;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  pageScope: string;
  isSpeakable: boolean;
  sortOrder: number;
  isActive: boolean;
  deletedAt?: string | null;
  updatedAt: string;
}

export type LeadStatus = "new" | "contacted" | "quoted" | "closed" | "spam";
export type LeadSource =
  | "contact_form"
  | "quick_quote_finder"
  | "bulk_quote"
  | "brand_inquiry"
  | "whatsapp_click";

export interface LeadRecord {
  id: string;
  source: LeadSource;
  name: string; // Masked or "[ENCRYPTED]" at rest; encrypted ciphertext in nameEncrypted
  nameEncrypted?: string;
  phoneEncrypted: string;
  phoneMasked: string;
  phoneHash: string;
  emailEncrypted: string;
  emailMasked: string;
  emailHash?: string;
  useCase: string | null;
  budgetTier: string | null;
  category: string | null;
  preferredBrand: string | null;
  quantity: string | null;
  message: string; // Masked or "[ENCRYPTED]" at rest; encrypted ciphertext in messageEncrypted
  messageEncrypted?: string;
  whatsappPrefilledText: string;
  consentAccepted: boolean;
  consentTimestamp: string;
  retentionExpiresAt: string;
  status: LeadStatus;
  assignedToUserId?: string | null;
  internalNotes: string; // "" at rest; encrypted ciphertext in internalNotesEncrypted
  internalNotesEncrypted?: string;
  keyVersion?: number;
  pagePath: string;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SpamBlockEntry {
  id: string;
  kind: "phone" | "email";
  valueHash: string;
  valueMasked: string;
  reason: string;
  createdByEmail: string;
  createdAt: string;
}

export interface DeletionRequestRecord {
  id: string;
  contactMasked: string;
  contactHash: string;
  reason: string;
  status: "pending" | "completed";
  createdAt: string;
  completedAt: string | null;
}

export interface TrustCounter {
  id: "years" | "products" | "brands" | "customers";
  label: string;
  value: number | null;
  suffix: string;
  isVerified: boolean;
}

export interface HolidayClosure {
  date: string;
  label: string;
  note?: string;
}

export interface AnnouncementConfig {
  id: string;
  title: string;
  message: string;
  ctaLabel: string;
  ctaHref: string;
  displayType: "banner" | "popup";
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
}

export interface PageSeoOverride {
  routePath: string;
  seoTitle: string;
  metaDescription: string;
  h1Override: string | null;
  ogImageUrl: string | null;
  updatedAt: string;
}

export interface SiteSettings {
  trustCounters: TrustCounter[];
  holidayClosures: HolidayClosure[];
  socialLinks: {
    instagram: string;
    facebook: string;
    linkedin: string;
    youtube: string;
  };
  googleBusinessProfileUrl: string | null;
  googleReviewCount: number | null;
  googleReviewRating: number | null;
  warrantyPolicyText: string;
  pricingPolicyText: string;
  whatsappAutoReplyTemplate?: string;
  notificationRecipients?: string[];
  adminIpAllowlist: string[];
  leadRetentionMonths: number;
  alertWebhookUrl: string;
  keyVersion: number;
  lastPublishedAt?: string | null;
  lastCacheRefreshAt?: string | null;
  lastCacheRefreshOk?: boolean;
  updatedAt: string;
}

export type AuditOutcome = "success" | "failure" | "denied";

export interface AuditLogEntry {
  id: string;
  actorUserId: string;
  actorEmail: string;
  action:
    | "create"
    | "update"
    | "delete"
    | "restore"
    | "publish"
    | "export_csv"
    | "login"
    | "login_failed"
    | "logout"
    | "logout_all"
    | "reveal_pii"
    | "password_change"
    | "password_reset_request"
    | "password_reset_complete"
    | "mfa_setup"
    | "role_change"
    | "upload"
    | "access_denied"
    | "dpdp_purge";
  entityType: string;
  entityId: string;
  summary: string;
  changedFields?: Record<string, { before: unknown; after: unknown }>;
  ipAddress: string;
  userAgent?: string;
  outcome?: AuditOutcome;
  createdAt: string;
}

export interface CmsDatabaseState {
  users: AdminUser[];
  sessions: AdminSessionRecord[];
  passwordResetTokens?: PasswordResetTokenRecord[];
  heroMedia: HeroMediaItem[];
  shopCard: ShopCardConfig;
  trustBadges: TrustBadgeItem[];
  categories: CategoryRecord[];
  brands: BrandRecord[];
  products: ProductRecord[];
  gallery: GalleryItem[];
  faqs: FaqItem[];
  leads: LeadRecord[];
  spamBlocklist?: SpamBlockEntry[];
  deletionRequests: DeletionRequestRecord[];
  pageSeo: PageSeoOverride[];
  announcements: AnnouncementConfig[];
  settings: SiteSettings;
  auditLogs: AuditLogEntry[];
}
