import { NextRequest, NextResponse } from 'next/server';
import { jobsQuerySchema } from '@/types/veeam';
import { getJobs } from '@/lib/db/veeam-queries';
import { memoryCache } from '@/lib/cache/memory-cache';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const rawQuery = {
      status: searchParams.get('status') || 'all',
      search: searchParams.get('search') || '',
      page: searchParams.get('page') || '1',
      limit: searchParams.get('limit') || '20',
    };

    const parsed = jobsQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid jobs query parameters.',
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const { status, search, page, limit } = parsed.data;
    const cacheKey = `jobs:${status}:${search}:${page}:${limit}`;

    const cachedData = memoryCache.get(cacheKey);
    if (cachedData) {
      return NextResponse.json(
        {
          success: true,
          ...(cachedData as object),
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

    const result = await getJobs({ status, search, page, limit });
    memoryCache.set(cacheKey, result, env.CACHE_TTL_SECONDS);

    return NextResponse.json(
      {
        success: true,
        ...result,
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
          message: 'An unexpected error occurred while fetching job list.',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
