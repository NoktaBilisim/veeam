import { NextRequest, NextResponse } from 'next/server';
import { sessionParamsSchema } from '@/types/veeam';
import { getSessionById } from '@/lib/db/veeam-queries';
import { memoryCache } from '@/lib/cache/memory-cache';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const parsedParams = sessionParamsSchema.safeParse(params);
    if (!parsedParams.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid session ID parameter.',
            details: parsedParams.error.format(),
          },
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const sessionId = parsedParams.data.id;
    const cacheKey = `session:${sessionId}`;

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

    const session = await getSessionById(sessionId);
    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Session with ID ${sessionId} was not found.`,
          },
          timestamp: new Date().toISOString(),
        },
        { status: 404 }
      );
    }

    memoryCache.set(cacheKey, session, env.CACHE_TTL_SECONDS);

    return NextResponse.json(
      {
        success: true,
        data: session,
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
          message: 'An unexpected error occurred while fetching session details.',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
