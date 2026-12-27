import type { PermissionKey, UserRole } from "./types";

export const ALL_PERMISSIONS: PermissionKey[] = [
  "dashboard:view",
  "hero:read",
  "hero:write",
  "shop_card:read",
  "shop_card:write",
  "trust_badges:read",
  "trust_badges:write_docs",
  "trust_badges:verify",
  "trust_badges:delete",
  "catalog:read",
  "catalog:write",
  "catalog:verify_brand",
  "gallery:read",
  "gallery:write",
  "faqs:read",
  "faqs:write",
  "leads:read",
  "leads:update_status",
  "leads:reveal_pii",
  "leads:export",
  "leads:delete",
  "media:upload",
  "settings:read",
  "settings:write",
  "users:manage",
  "audit:read",
  "audit:export",
];

export const ROLE_PERMISSION_MATRIX: Record<UserRole, ReadonlySet<PermissionKey>> = {
  owner: new Set<PermissionKey>(ALL_PERMISSIONS),
  editor: new Set<PermissionKey>([
    "dashboard:view",
    "hero:read",
    "hero:write",
    "shop_card:read",
    "shop_card:write",
    "trust_badges:read",
    "trust_badges:write_docs",
    "catalog:read",
    "catalog:write",
    "gallery:read",
    "gallery:write",
    "faqs:read",
    "faqs:write",
    "media:upload",
  ]),
  content_viewer: new Set<PermissionKey>([
    "dashboard:view",
    "hero:read",
    "shop_card:read",
    "trust_badges:read",
    "catalog:read",
    "gallery:read",
    "faqs:read",
  ]),
  lead_handler: new Set<PermissionKey>([
    "leads:read",
    "leads:update_status",
    "leads:reveal_pii",
  ]),
};

export const PERMISSION_MATRIX_DOC: Array<{
  feature: string;
  owner: string;
  editor: string;
  content_viewer: string;
  lead_handler: string;
}> = [
  {
    feature: "Dashboard Overview",
    owner: "Full",
    editor: "View",
    content_viewer: "Read-only",
    lead_handler: "Denied (403)",
  },
  {
    feature: "Hero Media & Scheduling",
    owner: "Full",
    editor: "Read & Edit",
    content_viewer: "Read-only",
    lead_handler: "Denied (403)",
  },
  {
    feature: "Shop Card & Business Hours",
    owner: "Full",
    editor: "Read & Edit",
    content_viewer: "Read-only",
    lead_handler: "Denied (403)",
  },
  {
    feature: "Trust Badges & Certificates",
    owner: "Full (Verify & Delete)",
    editor: "Upload docs / Edit label only",
    content_viewer: "Read-only",
    lead_handler: "Denied (403)",
  },
  {
    feature: "Products, Brands & Categories",
    owner: "Full (Verify Brand Auth)",
    editor: "Read & Edit (No Brand Verify)",
    content_viewer: "Read-only",
    lead_handler: "Denied (403)",
  },
  {
    feature: "Visual Gallery",
    owner: "Full",
    editor: "Read & Edit",
    content_viewer: "Read-only",
    lead_handler: "Denied (403)",
  },
  {
    feature: "FAQs & Schema",
    owner: "Full",
    editor: "Read & Edit",
    content_viewer: "Read-only",
    lead_handler: "Denied (403)",
  },
  {
    feature: "Customer Inquiries (Masked List & Status)",
    owner: "Full",
    editor: "Denied (403)",
    content_viewer: "Denied (403)",
    lead_handler: "View & Update Status",
  },
  {
    feature: "Customer Phone Reveal (Audited)",
    owner: "Allowed (Audited)",
    editor: "Denied (403)",
    content_viewer: "Denied (403)",
    lead_handler: "Allowed (Audited)",
  },
  {
    feature: "Lead CSV Export & Deletion",
    owner: "Allowed (Audited)",
    editor: "Denied (403)",
    content_viewer: "Denied (403)",
    lead_handler: "Denied (403)",
  },
  {
    feature: "Site Settings, SEO & Announcements",
    owner: "Full",
    editor: "Denied (403)",
    content_viewer: "Denied (403)",
    lead_handler: "Denied (403)",
  },
  {
    feature: "User Management & Audit Logs",
    owner: "Full",
    editor: "Denied (403)",
    content_viewer: "Denied (403)",
    lead_handler: "Denied (403)",
  },
];

export function normalizeUserRole(raw: string | undefined | null): UserRole {
  if (raw === "owner") return "owner";
  if (raw === "editor") return "editor";
  if (raw === "lead_handler") return "lead_handler";
  if (raw === "content_viewer" || raw === "viewer") return "content_viewer";
  return "content_viewer";
}

export function getEffectivePermissions(
  role: UserRole,
  customPermissions?: PermissionKey[] | null
): Set<PermissionKey> {
  if (role === "owner") {
    return new Set(ALL_PERMISSIONS);
  }
  if (Array.isArray(customPermissions) && customPermissions.length > 0) {
    return new Set(customPermissions);
  }
  return new Set(ROLE_PERMISSION_MATRIX[role] || ROLE_PERMISSION_MATRIX.content_viewer);
}

export function hasPermission(
  role: UserRole,
  permission: PermissionKey,
  customPermissions?: PermissionKey[] | null
): boolean {
  return getEffectivePermissions(role, customPermissions).has(permission);
}

