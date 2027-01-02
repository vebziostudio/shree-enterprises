import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import * as schema from "../db/schema";
import type { AuditLogEntry, CmsDatabaseState, LeadRecord } from "./types";
import { createInitialSeedState } from "../data/seed";
import { SOFT_DELETE_RETENTION_MS } from "./constants";
import { redactSensitiveChanges } from "./crypto-fields";
import { normalizeUserRole } from "./rbac";

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "cms-store.json");

let writeQueue: Promise<void> = Promise.resolve();
let pgPool: Pool | null = null;
let cachedState: CmsDatabaseState | null = null;
let cachedLocalMtimeMs = 0;
let cachedPgAtMs = 0;
const PG_CACHE_TTL_MS = 3000;

function getPgPool(): Pool | null {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) return null;
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: dbUrl,
      ssl:
        dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1")
          ? false
          : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

function normalizeLoadedState(parsed: CmsDatabaseState): CmsDatabaseState {
  if (!parsed.sessions) parsed.sessions = [];
  if (!parsed.passwordResetTokens) parsed.passwordResetTokens = [];
  if (!parsed.trustBadges) parsed.trustBadges = [];
  if (!parsed.deletionRequests) parsed.deletionRequests = [];
  if (!parsed.spamBlocklist) parsed.spamBlocklist = [];
  if (!parsed.auditLogs) parsed.auditLogs = [];

  parsed.users = (parsed.users || []).map((u) => ({
    ...u,
    role: normalizeUserRole(u.role),
    recoveryCodesHashes: u.recoveryCodesHashes || [],
    knownDeviceHashes: u.knownDeviceHashes || [],
  }));
  return parsed;
}

async function ensureLocalFileDb(): Promise<CmsDatabaseState> {
  try {
    const stat = await fs.stat(LOCAL_DB_PATH);
    if (cachedState && stat.mtimeMs === cachedLocalMtimeMs) {
      return cachedState;
    }
    const raw = await fs.readFile(LOCAL_DB_PATH, "utf8");
    const parsed = normalizeLoadedState(JSON.parse(raw) as CmsDatabaseState);
    cachedState = parsed;
    cachedLocalMtimeMs = stat.mtimeMs;
    return parsed;
  } catch {
    const initial = normalizeLoadedState(await createInitialSeedState());
    await fs.mkdir(path.dirname(LOCAL_DB_PATH), { recursive: true });
    await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    const stat = await fs.stat(LOCAL_DB_PATH);
    cachedState = initial;
    cachedLocalMtimeMs = stat.mtimeMs;
    return initial;
  }
}

async function ensurePgState(): Promise<CmsDatabaseState> {
  const pool = getPgPool();
  if (!pool) return ensureLocalFileDb();

  if (cachedState && Date.now() - cachedPgAtMs < PG_CACHE_TTL_MS) {
    return cachedState;
  }

  const db = drizzle(pool, { schema });
  const rows = await db
    .select()
    .from(schema.cmsStateDocuments)
    .where(eq(schema.cmsStateDocuments.key, "main"))
    .limit(1);

  if (rows.length > 0 && rows[0].payload) {
    const parsed = normalizeLoadedState(rows[0].payload as CmsDatabaseState);
    cachedState = parsed;
    cachedPgAtMs = Date.now();
    return parsed;
  }

  const initial = normalizeLoadedState(await createInitialSeedState());
  await db
    .insert(schema.cmsStateDocuments)
    .values({ key: "main", payload: initial, updatedAt: new Date() })
    .onConflictDoNothing();
  cachedState = initial;
  cachedPgAtMs = Date.now();
  return initial;
}

export async function readCmsState(): Promise<CmsDatabaseState> {
  if (getPgPool()) {
    return ensurePgState();
  }
  return ensureLocalFileDb();
}

function purgeExpiredSoftDeleted<T extends { deletedAt?: string | null }>(
  items: T[],
  nowMs: number
): T[] {
  return items.filter((item) => {
    if (!item.deletedAt) return true;
    const deletedMs = Date.parse(item.deletedAt);
    return Number.isNaN(deletedMs) || nowMs - deletedMs < SOFT_DELETE_RETENTION_MS;
  });
}

export async function mutateCmsState<T>(
  mutator: (draft: CmsDatabaseState) => Promise<T> | T
): Promise<T> {
  let result!: T;
  const run = async () => {
    const current = await readCmsState();
    const draft = structuredClone(current);
    result = await mutator(draft);

    const nowMs = Date.now();
    // Enforce DPDP retention cleanup opportunistically on inactive/closed leads
    draft.leads = draft.leads.filter((l) => {
      if (l.deletedAt) {
        const dMs = Date.parse(l.deletedAt);
        if (!Number.isNaN(dMs) && nowMs - dMs >= SOFT_DELETE_RETENTION_MS) return false;
      }
      if (l.status !== "closed" && l.status !== "spam") return true;
      const expMs = Date.parse(l.retentionExpiresAt || "");
      return Number.isNaN(expMs) || expMs > nowMs;
    });

    // Purge expired soft-deleted items older than 30 days
    draft.heroMedia = purgeExpiredSoftDeleted(draft.heroMedia, nowMs);
    draft.products = purgeExpiredSoftDeleted(draft.products, nowMs);
    draft.brands = purgeExpiredSoftDeleted(draft.brands, nowMs);
    draft.gallery = purgeExpiredSoftDeleted(draft.gallery, nowMs);
    draft.faqs = purgeExpiredSoftDeleted(draft.faqs, nowMs);
    draft.trustBadges = purgeExpiredSoftDeleted(draft.trustBadges, nowMs);
    draft.passwordResetTokens = (draft.passwordResetTokens || []).filter(
      (t) => Date.parse(t.expiresAt) > nowMs - 24 * 60 * 60 * 1000
    );

    const pool = getPgPool();
    if (pool) {
      const db = drizzle(pool, { schema });
      await db
        .insert(schema.cmsStateDocuments)
        .values({ key: "main", payload: draft, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: schema.cmsStateDocuments.key,
          set: { payload: draft, updatedAt: new Date() },
        });
      cachedState = draft;
      cachedPgAtMs = Date.now();
    } else {
      await fs.mkdir(path.dirname(LOCAL_DB_PATH), { recursive: true });
      const tmpPath = `${LOCAL_DB_PATH}.${crypto.randomBytes(4).toString("hex")}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(draft, null, 2), "utf8");
      await fs.rename(tmpPath, LOCAL_DB_PATH);
      const stat = await fs.stat(LOCAL_DB_PATH);
      cachedState = draft;
      cachedLocalMtimeMs = stat.mtimeMs;
    }
  };

  writeQueue = writeQueue.then(run, run);
  await writeQueue;
  return result;
}

/**
 * Append-only security & content audit log (no truncation; redacts sensitive fields).
 */
export function appendAuditLog(
  draft: CmsDatabaseState,
  entry: Omit<AuditLogEntry, "id" | "createdAt">
) {
  const newEntry: AuditLogEntry = {
    ...entry,
    changedFields: redactSensitiveChanges(entry.changedFields),
    userAgent: (entry.userAgent || "unknown").slice(0, 240),
    outcome: entry.outcome || "success",
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  draft.auditLogs.unshift(newEntry);

  // Best-effort sync to normalized relational audit_logs table when Postgres is active
  const pool = getPgPool();
  if (pool) {
    try {
      const db = drizzle(pool, { schema });
      void db
        .insert(schema.auditLogsTable)
        .values({
          id: newEntry.id,
          actorUserId: newEntry.actorUserId,
          actorEmail: newEntry.actorEmail,
          action: newEntry.action,
          entityType: newEntry.entityType,
          entityId: newEntry.entityId,
          summary: newEntry.summary,
          changedFields: newEntry.changedFields || null,
          ipAddress: newEntry.ipAddress,
          userAgent: newEntry.userAgent || "unknown",
          outcome: newEntry.outcome || "success",
          createdAt: new Date(newEntry.createdAt),
        })
        .onConflictDoNothing()
        .catch(() => {});
    } catch {
      // Non-blocking sync
    }
  }
}

export async function saveLeadToDb(
  leadInput: Omit<LeadRecord, "id" | "status" | "internalNotes" | "createdAt" | "updatedAt">
): Promise<LeadRecord> {
  const now = new Date().toISOString();
  const lead: LeadRecord = {
    ...leadInput,
    id: crypto.randomUUID(),
    status: "new",
    internalNotes: "",
    createdAt: now,
    updatedAt: now,
  };

  await mutateCmsState((draft) => {
    draft.leads.unshift(lead);
  });

  const pool = getPgPool();
  if (pool) {
    try {
      const db = drizzle(pool, { schema });
      await db
        .insert(schema.leadsTable)
        .values({
          id: lead.id,
          source: lead.source,
          name: lead.name,
          nameEncrypted: lead.nameEncrypted || "",
          phoneEncrypted: lead.phoneEncrypted,
          phoneMasked: lead.phoneMasked,
          phoneHash: lead.phoneHash,
          emailEncrypted: lead.emailEncrypted,
          emailMasked: lead.emailMasked,
          emailHash: lead.emailHash || "",
          useCase: lead.useCase,
          budgetTier: lead.budgetTier,
          category: lead.category,
          preferredBrand: lead.preferredBrand,
          quantity: lead.quantity,
          message: lead.message,
          messageEncrypted: lead.messageEncrypted || "",
          whatsappPrefilledText: lead.whatsappPrefilledText,
          consentAccepted: lead.consentAccepted,
          consentTimestamp: new Date(lead.consentTimestamp),
          retentionExpiresAt: new Date(lead.retentionExpiresAt),
          status: lead.status,
          assignedToUserId: lead.assignedToUserId || null,
          internalNotes: lead.internalNotes,
          internalNotesEncrypted: lead.internalNotesEncrypted || "",
          keyVersion: lead.keyVersion || 1,
          pagePath: lead.pagePath,
          createdAt: new Date(lead.createdAt),
          updatedAt: new Date(lead.updatedAt),
        })
        .onConflictDoNothing();
    } catch {
      // Normalized relational table sync skipped if migration hasn't run yet
    }
  }

  return lead;
}
