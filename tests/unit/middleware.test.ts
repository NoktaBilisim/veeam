import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import { env } from '@/lib/env';

describe('Middleware (Auth & Rate Limiting)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Rate Limiting', () => {
    it('should attach rate limit headers to allowed requests', () => {
      const req = new NextRequest('http://localhost:3000/api/v1/overview', {
        headers: { 'x-forwarded-for': '192.168.100.1' },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('X-RateLimit-Limit')).toBe('100');
      expect(res.headers.get('X-RateLimit-Remaining')).toBeDefined();
      expect(res.headers.get('X-RateLimit-Reset')).toBeDefined();
    });

    it('should return 429 when IP exceeds 100 requests per minute', () => {
      const testIp = '192.168.200.55';

      // Send 100 requests to consume limit
      for (let i = 0; i < 100; i++) {
        const req = new NextRequest('http://localhost:3000/api/v1/overview', {
          headers: { 'x-forwarded-for': testIp },
        });
        const res = middleware(req);
        expect(res.status).toBe(200);
      }

      // 101st request should be rate-limited
      const blockedReq = new NextRequest('http://localhost:3000/api/v1/overview', {
        headers: { 'x-forwarded-for': testIp },
      });
      const blockedRes = middleware(blockedReq);

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.headers.get('Retry-After')).toBeDefined();
      expect(blockedRes.headers.get('X-RateLimit-Remaining')).toBe('0');
    });
  });

  describe('Static & Health Route Exemptions', () => {
    it('should bypass auth for /api/v1/health even if AUTH_ENABLED=true', () => {
      // Mock AUTH_ENABLED as true
      vi.spyOn(env, 'AUTH_ENABLED', 'get').mockReturnValue(true);

      const req = new NextRequest('http://localhost:3000/api/v1/health', {
        headers: { 'x-forwarded-for': '192.168.100.2' },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
    });

    it('should bypass auth for static files like favicon.ico and images', () => {
      vi.spyOn(env, 'AUTH_ENABLED', 'get').mockReturnValue(true);

      const req = new NextRequest('http://localhost:3000/favicon.ico');
      const res = middleware(req);

      expect(res.status).toBe(200);
    });
  });

  describe('Authentication Enforcement (AUTH_ENABLED=true)', () => {
    beforeEach(() => {
      vi.spyOn(env, 'AUTH_ENABLED', 'get').mockReturnValue(true);
      vi.spyOn(env, 'AUTH_USER', 'get').mockReturnValue('admin');
      vi.spyOn(env, 'AUTH_PASSWORD', 'get').mockReturnValue('Secret123!');
      vi.spyOn(env, 'DISPLAY_TOKEN', 'get').mockReturnValue('valid-wallboard-token');
    });

    it('should return 401 when requesting API without credentials', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/jobs', {
        headers: { 'x-forwarded-for': '192.168.100.10' },
      });
      const res = middleware(req);

      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('UNAUTHORIZED');
      expect(res.headers.get('WWW-Authenticate')).toContain('Basic');
    });

    it('should allow API request with valid X-Display-Token header', () => {
      const req = new NextRequest('http://localhost:3000/api/v1/jobs', {
        headers: {
          'x-forwarded-for': '192.168.100.11',
          'x-display-token': 'valid-wallboard-token',
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
    });

    it('should allow API request with valid ?token query param', () => {
      const req = new NextRequest('http://localhost:3000/api/v1/jobs?token=valid-wallboard-token', {
        headers: { 'x-forwarded-for': '192.168.100.12' },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
    });

    it('should allow API request with valid Bearer token in Authorization header', () => {
      const req = new NextRequest('http://localhost:3000/api/v1/jobs', {
        headers: {
          'x-forwarded-for': '192.168.100.13',
          authorization: 'Bearer valid-wallboard-token',
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
    });

    it('should allow API request with valid Basic Auth credentials', () => {
      const credentials = btoa('admin:Secret123!');
      const req = new NextRequest('http://localhost:3000/api/v1/jobs', {
        headers: {
          'x-forwarded-for': '192.168.100.14',
          authorization: `Basic ${credentials}`,
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
    });

    it('should reject API request with invalid Basic Auth password', async () => {
      const credentials = btoa('admin:WrongPassword');
      const req = new NextRequest('http://localhost:3000/api/v1/jobs', {
        headers: {
          'x-forwarded-for': '192.168.100.15',
          authorization: `Basic ${credentials}`,
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error.code).toBe('UNAUTHORIZED');
    });
  });
});
