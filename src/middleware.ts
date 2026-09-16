import { NextRequest, NextResponse } from 'next/server';
import { env } from '@/lib/env';

// In-memory sliding rate limit store: IP -> { count, resetTime }
interface RateLimitRecord {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitRecord>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_MINUTE = 100;

// Periodic cleanup to avoid memory leak
function cleanupExpiredRateLimits(now: number) {
  for (const [ip, record] of rateLimitMap.entries()) {
    if (now > record.resetTime) {
      rateLimitMap.delete(ip);
    }
  }
}

function checkRateLimit(ip: string): {
  allowed: boolean;
  remaining: number;
  reset: number;
  retryAfter: number;
} {
  const now = Date.now();

  if (rateLimitMap.size > 5000) {
    cleanupExpiredRateLimits(now);
  }

  const record = rateLimitMap.get(ip);

  if (!record || now > record.resetTime) {
    const resetTime = now + RATE_LIMIT_WINDOW_MS;
    rateLimitMap.set(ip, { count: 1, resetTime });
    return {
      allowed: true,
      remaining: MAX_REQUESTS_PER_MINUTE - 1,
      reset: Math.ceil(resetTime / 1000),
      retryAfter: 0,
    };
  }

  if (record.count >= MAX_REQUESTS_PER_MINUTE) {
    const retryAfter = Math.max(1, Math.ceil((record.resetTime - now) / 1000));
    return {
      allowed: false,
      remaining: 0,
      reset: Math.ceil(record.resetTime / 1000),
      retryAfter,
    };
  }

  record.count += 1;
  return {
    allowed: true,
    remaining: MAX_REQUESTS_PER_MINUTE - record.count,
    reset: Math.ceil(record.resetTime / 1000),
    retryAfter: 0,
  };
}

function extractClientIp(req: NextRequest): string {
  const xForwardedFor = req.headers.get('x-forwarded-for');
  if (xForwardedFor) {
    const firstIp = xForwardedFor.split(',')[0].trim();
    if (firstIp) return firstIp;
  }
  const xRealIp = req.headers.get('x-real-ip');
  if (xRealIp) return xRealIp.trim();
  return (req as { ip?: string }).ip || '127.0.0.1';
}

function validateAuth(req: NextRequest): boolean {
  const authEnabled = env.AUTH_ENABLED;
  if (!authEnabled) {
    return true;
  }

  // 1. Check Display Token via header (X-Display-Token)
  const headerToken = req.headers.get('x-display-token');
  if (headerToken && headerToken === env.DISPLAY_TOKEN) {
    return true;
  }

  // 2. Check Display Token via query param (?token=... or ?display_token=...)
  const queryToken = req.nextUrl.searchParams.get('token') || req.nextUrl.searchParams.get('display_token');
  if (queryToken && queryToken === env.DISPLAY_TOKEN) {
    return true;
  }

  // 3. Check Authorization header (Bearer or Basic)
  const authHeader = req.headers.get('authorization');
  if (authHeader) {
    if (authHeader.startsWith('Bearer ')) {
      const bearerToken = authHeader.slice(7).trim();
      if (bearerToken === env.DISPLAY_TOKEN) {
        return true;
      }
    }

    if (authHeader.startsWith('Basic ')) {
      const base64Credentials = authHeader.slice(6).trim();
      try {
        const decoded = atob(base64Credentials);
        const [username, ...passwordParts] = decoded.split(':');
        const password = passwordParts.join(':');

        const expectedUser = env.AUTH_USER;
        const expectedPass = env.AUTH_PASSWORD;

        if (username === expectedUser && password === expectedPass) {
          return true;
        }
      } catch {
        return false;
      }
    }
  }

  return false;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Exclude static assets and health check endpoint from authentication
  const isHealthCheck = pathname === '/api/v1/health';
  const isStaticFile =
    pathname.startsWith('/_next/') ||
    pathname === '/favicon.ico' ||
    /\.(svg|png|jpg|jpeg|gif|webp|ico|css|js)$/i.test(pathname);

  if (isStaticFile) {
    return NextResponse.next();
  }

  // 2. Rate Limiting Check (Intranet DoS Protection)
  const clientIp = extractClientIp(req);
  const rateLimit = checkRateLimit(clientIp);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Rate limit is 100 requests per minute.',
        },
        timestamp: new Date().toISOString(),
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateLimit.retryAfter),
          'X-RateLimit-Limit': String(MAX_REQUESTS_PER_MINUTE),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(rateLimit.reset),
        },
      }
    );
  }

  // 3. Authentication Check (if AUTH_ENABLED is true and not health check)
  if (!isHealthCheck && !validateAuth(req)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required. Please provide valid credentials or display token.',
          },
          timestamp: new Date().toISOString(),
        },
        {
          status: 401,
          headers: {
            'WWW-Authenticate': 'Basic realm="Veeam Dashboard"',
          },
        }
      );
    }

    return new NextResponse('Authentication Required', {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="Veeam Dashboard"',
      },
    });
  }

  // 4. Continue with Rate Limit headers attached
  const res = NextResponse.next();
  res.headers.set('X-RateLimit-Limit', String(MAX_REQUESTS_PER_MINUTE));
  res.headers.set('X-RateLimit-Remaining', String(rateLimit.remaining));
  res.headers.set('X-RateLimit-Reset', String(rateLimit.reset));

  return res;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
