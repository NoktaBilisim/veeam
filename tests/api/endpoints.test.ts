import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getOverview } from '@/app/api/v1/overview/route';
import { GET as getJobs } from '@/app/api/v1/jobs/route';
import { GET as getSession } from '@/app/api/v1/sessions/[id]/route';
import { GET as getWorkloads } from '@/app/api/v1/workloads/route';
import { GET as getRepositories } from '@/app/api/v1/repositories/route';
import { GET as getHealth } from '@/app/api/v1/health/route';
import { memoryCache } from '@/lib/cache/memory-cache';

describe('API Route Handlers (/api/v1/*)', () => {
  beforeEach(() => {
    memoryCache.clear();
  });

  describe('GET /api/v1/overview (AC-1, AC-2)', () => {
    it('AC-1: should return 200 with overview payload', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/overview?range=24h');
      const res = await getOverview(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.summary).toBeDefined();
      expect(json.data.hourlyTrend).toBeInstanceOf(Array);
      expect(res.headers.get('X-Cache')).toBe('MISS');
    });

    it('AC-12: should return cached result on second call', async () => {
      const req1 = new NextRequest('http://localhost:3000/api/v1/overview?range=24h');
      await getOverview(req1);

      const req2 = new NextRequest('http://localhost:3000/api/v1/overview?range=24h');
      const res2 = await getOverview(req2);
      expect(res2.headers.get('X-Cache')).toBe('HIT');
    });

    it('should return 400 for invalid range parameter', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/overview?range=invalid_range');
      const res = await getOverview(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/jobs (AC-3)', () => {
    it('AC-3: should return 200 with paginated jobs', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/jobs?status=all&page=1&limit=5');
      const res = await getJobs(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data).toBeInstanceOf(Array);
      expect(json.pagination).toBeDefined();
      expect(json.pagination.page).toBe(1);
    });

    it('should return 400 on invalid page parameter', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/jobs?page=-5');
      const res = await getJobs(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
    });
  });

  describe('GET /api/v1/sessions/:id (AC-4)', () => {
    it('AC-4: should return 200 with session detail for existing session', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/sessions/aaaa1111-aaaa-1111-aaaa-111111111101');
      const res = await getSession(req, { params: { id: 'aaaa1111-aaaa-1111-aaaa-111111111101' } });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.id).toBe('aaaa1111-aaaa-1111-aaaa-111111111101');
      expect(json.data.taskSessions).toBeInstanceOf(Array);
    });

    it('AC-4: should return 404 for non-existent valid uuid session', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/sessions/00000000-0000-0000-0000-000000000000');
      const res = await getSession(req, { params: { id: '00000000-0000-0000-0000-000000000000' } });
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('NOT_FOUND');
    });

    it('AC-4: should return 400 for invalid session id format', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/sessions/random-invalid-uuid');
      const res = await getSession(req, { params: { id: 'random-invalid-uuid' } });
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/workloads (AC-5)', () => {
    it('AC-5: should return 200 with workloads list and RPO info', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/workloads?rpoViolation=false&page=1&limit=10');
      const res = await getWorkloads(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data).toBeInstanceOf(Array);
      expect(json.pagination).toBeDefined();
    });
  });

  describe('GET /api/v1/repositories (AC-6)', () => {
    it('AC-6: should return 200 with list of storage repositories', async () => {
      const req = new NextRequest('http://localhost:3000/api/v1/repositories');
      const res = await getRepositories(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data).toBeInstanceOf(Array);
      expect(json.data.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/v1/health (AC-9, AC-13)', () => {
    it('AC-9: should return health check status and cache statistics', async () => {
      const res = await getHealth();
      const json = await res.json();

      expect([200, 503]).toContain(res.status);
      expect(json.status).toBeDefined();
      expect(json.uptimeSeconds).toBeGreaterThanOrEqual(0);
      expect(json.database).toBeDefined();
      expect(json.cache).toBeDefined();
    });
  });
});
