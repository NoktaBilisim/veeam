import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { checkDbHealth } from '@/lib/db/client';
import { memoryCache } from '@/lib/cache/memory-cache';
import { HealthResponse } from '@/types/veeam';

export const dynamic = 'force-dynamic';

export async function GET() {
  const uptime = Math.floor(process.uptime());
  const dbHealth = await checkDbHealth();
  const cacheStats = memoryCache.getStats();

  let status: 'UP' | 'DEGRADED' | 'DOWN' = 'UP';
  if (!dbHealth.connected) {
    status = env.MOCK_DATA_FALLBACK ? 'DEGRADED' : 'DOWN';
  }

  const healthData: HealthResponse = {
    status,
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: env.NODE_ENV,
    uptimeSeconds: uptime,
    dbConnected: dbHealth.connected,
    dbLatencyMs: dbHealth.latencyMs,
    cacheHitRatio: cacheStats.hitRatio,
    database: {
      connected: dbHealth.connected,
      poolMax: env.VEEAM_DB_POOL_MAX,
    },
    cache: {
      ttlSeconds: env.CACHE_TTL_SECONDS,
      size: cacheStats.keysCount,
      hits: cacheStats.hitCount,
      misses: cacheStats.missCount,
    },
    sla: {
      targetPercent: env.SLA_TARGET_PERCENT,
    },
  };

  const statusCode = status === 'DOWN' ? 503 : 200;

  return NextResponse.json(healthData, {
    status: statusCode,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
