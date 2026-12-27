import { NextResponse } from "next/server";
import { Pool } from "pg";

export const dynamic = "force-dynamic";

/**
 * Lightweight uptime and database connectivity check for monitoring.
 * Never exposes connection strings, secrets, or internal stack traces.
 */
export async function GET() {
  const dbUrl = process.env.DATABASE_URL?.trim();

  if (!dbUrl) {
    return NextResponse.json(
      {
        status: "ok",
        database: "local-store",
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }

  const pool = new Pool({
    connectionString: dbUrl,
    ssl:
      dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1")
        ? false
        : { rejectUnauthorized: false },
    connectionTimeoutMillis: 4000,
  });

  try {
    await pool.query("SELECT 1");
    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  } finally {
    await pool.end().catch(() => {});
  }
}

