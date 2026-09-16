import { NextRequest, NextResponse } from 'next/server';
import { overviewQuerySchema } from '@/types/veeam';
import { getOverviewData } from '@/lib/db/veeam-queries';
import { memoryCache } from '@/lib/cache/memory-cache';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get('range') || '24h';

    const parsed = overviewQuerySchema.safeParse({ range: rawRange });
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid range query parameter. Allowed values: 24h, 7d, 30d.',
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const range = parsed.data.range;
    const cacheKey = `overview:${range}`;

    const cachedData = memoryCache.get(cacheKey);
    if (cachedData) {
      return NextResponse.json(
        {
          success: true,
          data: cachedData,
          timestamp: new Date().toISOString(),
        },
        {
          status: 200,
          headers: {
            'X-Cache': 'HIT',
            'Cache-Control': `public, max-age=${env.CACHE_TTL_SECONDS}`,
          },
        }
      );
    }

    const data = await getOverviewData(range);
    memoryCache.set(cacheKey, data, env.CACHE_TTL_SECONDS);

    return NextResponse.json(
      {
        success: true,
        data,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          'X-Cache': 'MISS',
          'Cache-Control': `public, max-age=${env.CACHE_TTL_SECONDS}`,
        },
      }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An unexpected error occurred while fetching overview metrics.',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
