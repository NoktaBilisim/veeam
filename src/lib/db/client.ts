import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { env } from '@/lib/env';

// Global singleton pool instance for Next.js hot reload safety
declare global {
  // eslint-disable-next-line no-var
  var __veeamDbPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __veeamLastHealth: { connected: boolean; latencyMs: number; error?: string; version?: string; timestamp: number } | undefined;
}

const HEALTH_CHECK_CACHE_TTL_MS = 5000;

function createPool(): Pool {
  // In test environment or fallback, use a short connection timeout so tests run instantly
  const connectionTimeout = process.env.NODE_ENV === 'test' ? 800 : env.VEEAM_DB_TIMEOUT_MS;

  return new Pool({
    host: env.VEEAM_DB_HOST,
    port: env.VEEAM_DB_PORT,
    database: env.VEEAM_DB_NAME,
    user: env.VEEAM_DB_USER,
    password: env.VEEAM_DB_PASSWORD || undefined,
    ssl: env.VEEAM_DB_SSL
      ? {
          rejectUnauthorized: env.VEEAM_DB_SSL_REJECT_UNAUTHORIZED,
        }
      : false,
    max: env.VEEAM_DB_POOL_MAX,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: connectionTimeout,
  });
}

export const pool: Pool = global.__veeamDbPool || createPool();

if (process.env.NODE_ENV !== 'production') {
  global.__veeamDbPool = pool;
}

/**
 * Validates that query is strictly a read-only SELECT statement.
 */
export function validateReadOnlySql(sql: string): void {
  const trimmed = sql.trim().toUpperCase();
  const forbiddenKeywords = ['INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'TRUNCATE', 'CREATE', 'GRANT', 'REVOKE'];

  for (const keyword of forbiddenKeywords) {
    const regex = new RegExp(`\\b${keyword}\\b`, 'i');
    if (regex.test(trimmed)) {
      throw new Error(`Security Violation: Write operations are forbidden. Keyword detected: ${keyword}`);
    }
  }

  if (!trimmed.startsWith('SELECT') && !trimmed.startsWith('WITH')) {
    throw new Error('Security Violation: Only SELECT or WITH (CTE) queries are allowed.');
  }
}

/**
 * Safe read-only query executor with timeout and transaction isolation.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  validateReadOnlySql(sql);

  let client: PoolClient | null = null;
  try {
    client = await pool.connect();

    // Enforce read-only session characteristics and statement timeout
    await client.query('SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;');
    await client.query(`SET statement_timeout = '${env.VEEAM_DB_TIMEOUT_MS}ms';`);

    const result: QueryResult<T> = await client.query(sql, params);
    return result.rows;
  } finally {
    if (client) {
      client.release();
    }
  }
}

/**
 * Health check function to verify PostgreSQL connectivity and latency with cached status.
 */
export async function checkDbHealth(forceRefresh = false): Promise<{
  connected: boolean;
  latencyMs: number;
  error?: string;
  version?: string;
}> {
  const now = Date.now();
  if (!forceRefresh && global.__veeamLastHealth && (now - global.__veeamLastHealth.timestamp) < HEALTH_CHECK_CACHE_TTL_MS) {
    return {
      connected: global.__veeamLastHealth.connected,
      latencyMs: global.__veeamLastHealth.latencyMs,
      error: global.__veeamLastHealth.error,
      version: global.__veeamLastHealth.version,
    };
  }

  // If mock fallback is configured or in test mode without live DB flag
  if (env.MOCK_DATA_FALLBACK) {
    const cached = {
      connected: false,
      latencyMs: 0,
      error: 'Mock data fallback mode is enabled',
      timestamp: now,
    };
    global.__veeamLastHealth = cached;
    return cached;
  }

  const start = Date.now();
  let client: PoolClient | null = null;

  try {
    const connectPromise = pool.connect();
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Database connection timeout')), Math.min(1000, env.VEEAM_DB_TIMEOUT_MS))
    );

    client = await Promise.race([connectPromise, timeoutPromise]);
    const res = await client.query("SELECT 1 AS alive, current_setting('server_version') AS pg_version;");
    const latencyMs = Date.now() - start;
    const version = res.rows[0]?.pg_version as string | undefined;

    const healthResult = {
      connected: true,
      latencyMs,
      version,
      timestamp: Date.now(),
    };
    global.__veeamLastHealth = healthResult;
    return healthResult;
  } catch (err: unknown) {
    const latencyMs = Date.now() - start;
    const errorMsg = err instanceof Error ? err.message : 'Unknown database connection error';
    const healthResult = {
      connected: false,
      latencyMs,
      error: errorMsg,
      timestamp: Date.now(),
    };
    global.__veeamLastHealth = healthResult;
    return healthResult;
  } finally {
    if (client) {
      try {
        client.release();
      } catch {
        // ignore release error
      }
    }
  }
}
