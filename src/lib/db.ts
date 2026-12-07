import { Pool, types } from "pg";
import { readFileSync } from "node:fs";

types.setTypeParser(20, (v) => parseInt(v, 10));

const connectionString = process.env.DATABASE_URL || "";

/**
 * Build the TLS config for the connection pool.
 *
 * - If SSL_CERT_PATH points at a CA file, verify the server against it.
 * - Opt in to skipping verification only via DB_SSL_INSECURE=1 (not default).
 * - Remote/managed databases default to full certificate verification.
 * - Localhost / plain Postgres keeps the previous behaviour (no TLS).
 */
function buildSsl() {
  const certPath = process.env.SSL_CERT_PATH;
  if (certPath) {
    try {
      return { ca: readFileSync(certPath, "utf8"), rejectUnauthorized: true };
    } catch (error) {
      console.error(`[db] Could not read SSL_CERT_PATH (${certPath}):`, error);
    }
  }

  if (process.env.DB_SSL_INSECURE === "1") {
    console.warn("[db] DB_SSL_INSECURE=1 enabled - TLS certificate verification is disabled.");
    return { rejectUnauthorized: false };
  }

  const remote = /cockroachlabs\.cloud|sslmode=(require|verify-ca|verify-full)/.test(
    connectionString
  );
  if (remote) {
    return { rejectUnauthorized: true };
  }

  return undefined;
}

const pool = new Pool({
  connectionString,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: buildSsl(),
});

export async function query<T = any>(text: string, params?: any[]): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}

export async function queryOne<T = any>(text: string, params?: any[]): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] || null;
}

export async function queryScalar<T = any>(text: string, params?: any[]): Promise<T | null> {
  const rows = await query<{ result: T }>(text, params);
  return rows[0]?.result ?? null;
}

export { pool };
