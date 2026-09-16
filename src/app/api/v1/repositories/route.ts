import { NextRequest, NextResponse } from 'next/server';
import { repositoriesQuerySchema } from '@/types/veeam';
import { getRepositories } from '@/lib/db/veeam-queries';
import { memoryCache } from '@/lib/cache/memory-cache';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const rawQuery = {
      search: searchParams.get('search') || '',
    };

    const parsed = repositoriesQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid repositories query parameters.',
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const { search } = parsed.data;
    const cacheKey = `repositories:${search}`;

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

    let repos = await getRepositories();
    if (search) {
      const term = search.toLowerCase();
      repos = repos.filter((r) => r.name.toLowerCase().includes(term) || r.path.toLowerCase().includes(term));
    }

    memoryCache.set(cacheKey, repos, env.CACHE_TTL_SECONDS);

    return NextResponse.json(
      {
        success: true,
        data: repos,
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
          message: 'An unexpected error occurred while fetching repositories.',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
