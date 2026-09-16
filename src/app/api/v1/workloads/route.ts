import { NextRequest, NextResponse } from 'next/server';
import { workloadsQuerySchema } from '@/types/veeam';
import { getWorkloads } from '@/lib/db/veeam-queries';
import { memoryCache } from '@/lib/cache/memory-cache';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const rawQuery = {
      rpoViolation: searchParams.get('rpoViolation') || searchParams.get('rpo_violation') || 'false',
      search: searchParams.get('search') || '',
      page: searchParams.get('page') || '1',
      limit: searchParams.get('limit') || '50',
    };

    const parsed = workloadsQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid workloads query parameters.',
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const { rpoViolation, search, page, limit } = parsed.data;
    const cacheKey = `workloads:${rpoViolation}:${search}:${page}:${limit}`;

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

    const result = await getWorkloads({ rpoViolationOnly: rpoViolation, search, page, limit });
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
          message: 'An unexpected error occurred while fetching workloads list.',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
