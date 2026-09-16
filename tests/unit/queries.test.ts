import { describe, it, expect } from 'vitest';
import {
  getOverviewData,
  getJobs,
  getSessionById,
  getWorkloads,
  getRepositories,
} from '@/lib/db/veeam-queries';
import {
  getMockOverviewData,
  getMockJobs,
  getMockSessionById,
  getMockWorkloads,
  getMockRepositories,
} from '@/lib/db/mock-data';
import { validateReadOnlySql, query } from '@/lib/db/client';

describe('Veeam Queries & Mock Data Provider', () => {
  describe('Overview Metrics (AC-1, AC-2)', () => {
    it('AC-1: should return complete summary metrics', async () => {
      const data = await getOverviewData('24h');
      expect(data.summary).toBeDefined();
      expect(data.summary.totalJobs).toBeGreaterThan(0);
      expect(data.summary.totalSessions).toBeGreaterThanOrEqual(0);
      expect(data.summary.successRatePercent).toBeGreaterThanOrEqual(0);
      expect(data.summary.successRatePercent).toBeLessThanOrEqual(100);
      expect(data.hourlyTrend).toBeInstanceOf(Array);
      expect(data.hourlyTrend.length).toBeGreaterThan(0);
      expect(data.recentAlerts).toBeInstanceOf(Array);
    });

    it('AC-1: should support 7d and 30d range multipliers', () => {
      const d24 = getMockOverviewData('24h');
      const d7 = getMockOverviewData('7d');
      const d30 = getMockOverviewData('30d');

      expect(d7.summary.successfulSessions).toBeGreaterThan(d24.summary.successfulSessions);
      expect(d30.summary.successfulSessions).toBeGreaterThan(d7.summary.successfulSessions);
    });
  });

  describe('Jobs Query & Filtering (AC-3)', () => {
    it('AC-3: should return paginated list of jobs', async () => {
      const res = await getJobs({ page: 1, limit: 5 });
      expect(res.data.length).toBeLessThanOrEqual(5);
      expect(res.pagination.total).toBeGreaterThan(0);
      expect(res.pagination.page).toBe(1);
      expect(res.pagination.limit).toBe(5);
    });

    it('AC-3: should filter jobs by status', async () => {
      const res = await getJobs({ status: 'success' });
      for (const job of res.data) {
        expect(job.status?.toLowerCase()).toBe('success');
      }
    });

    it('AC-3: should filter jobs by search keyword', async () => {
      const res = await getJobs({ search: 'daily' });
      expect(res.data.length).toBeGreaterThan(0);
      for (const job of res.data) {
        const matches = job.name.toLowerCase().includes('daily') || job.description?.toLowerCase().includes('daily');
        expect(matches).toBe(true);
      }
    });
  });

  describe('Session Details (AC-4)', () => {
    it('AC-4: should retrieve session details with task log breakdown', async () => {
      const knownId = 'aaaa1111-aaaa-1111-aaaa-111111111101';
      const session = await getSessionById(knownId);
      expect(session).not.toBeNull();
      expect(session?.id).toBe(knownId);
      expect(session?.taskSessions).toBeInstanceOf(Array);
      expect(session?.taskSessions.length).toBeGreaterThan(0);
    });

    it('AC-4: should return fallback session for valid job id', async () => {
      const session = await getSessionById('11111111-1111-1111-1111-111111111105');
      expect(session).not.toBeNull();
    });

    it('AC-4: should return null for non-existent session id', async () => {
      const session = getMockSessionById('non-existent-uuid-999');
      expect(session).toBeNull();
    });
  });

  describe('Protected Workloads & RPO (AC-5)', () => {
    it('AC-5: should return protected workloads with RPO status', async () => {
      const res = await getWorkloads({ page: 1, limit: 10 });
      expect(res.data.length).toBeGreaterThan(0);
      expect(['OK', 'WARNING', 'CRITICAL']).toContain(res.data[0].rpoStatus);
    });

    it('AC-5: should filter exclusively RPO violation workloads', async () => {
      const res = await getWorkloads({ rpoViolationOnly: true });
      for (const workload of res.data) {
        expect(['WARNING', 'CRITICAL']).toContain(workload.rpoStatus);
      }
    });
  });

  describe('Repositories Capacity (AC-6)', () => {
    it('AC-6: should return backup repositories with capacity metrics and health status', async () => {
      const repos = await getRepositories();
      expect(repos.length).toBeGreaterThan(0);
      for (const repo of repos) {
        expect(repo.capacityBytes).toBeGreaterThan(0);
        expect(repo.usagePercent).toBeGreaterThanOrEqual(0);
        expect(['HEALTHY', 'WARNING', 'CRITICAL', 'OFFLINE']).toContain(repo.healthStatus);
      }
    });
  });

  describe('Read-Only SQL Enforcement (AC-8)', () => {
    it('AC-8: should validate and allow valid SELECT queries', () => {
      expect(() => {
        validateReadOnlySql('SELECT id, name FROM bjobs WHERE is_active = true');
      }).not.toThrow();

      expect(() => {
        validateReadOnlySql('select count(*) from bjob_sessions');
      }).not.toThrow();
    });

    it('AC-8: should validate and allow CTE WITH queries', () => {
      expect(() => {
        validateReadOnlySql(`
          WITH recent_sessions AS (
            SELECT job_id, max(creation_time) AS latest_run
            FROM bjob_sessions
            GROUP BY job_id
          )
          SELECT * FROM recent_sessions;
        `);
      }).not.toThrow();
    });

    it('AC-8: should reject write and DDL statements (INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, CREATE, GRANT, REVOKE)', () => {
      const forbiddenStatements = [
        'INSERT INTO bjobs (name) VALUES (\'malicious_job\')',
        'UPDATE bjobs SET is_active = false WHERE id = \'123\'',
        'DELETE FROM bjob_sessions WHERE id = \'123\'',
        'DROP TABLE bjobs CASCADE',
        'ALTER TABLE bjobs ADD COLUMN hacked text',
        'TRUNCATE TABLE bjob_sessions',
        'CREATE TABLE backdoor (id int)',
        'GRANT ALL PRIVILEGES ON DATABASE VeeamBackup TO attacker',
        'REVOKE CONNECT ON DATABASE VeeamBackup FROM veeam_readonly',
      ];

      for (const stmt of forbiddenStatements) {
        expect(() => validateReadOnlySql(stmt)).toThrow(/Security Violation: Write operations are forbidden/);
      }
    });

    it('AC-8: should reject non-SELECT / non-WITH statements', () => {
      const nonSelectStatements = [
        'EXEC sp_executesql',
        'COPY bjobs TO \'/tmp/dump.csv\'',
        'VACUUM FULL',
      ];

      for (const stmt of nonSelectStatements) {
        expect(() => validateReadOnlySql(stmt)).toThrow(/Security Violation/);
      }
    });

    it('AC-8: should reject write operations before executing in query()', async () => {
      await expect(query('DELETE FROM bjobs WHERE 1=1')).rejects.toThrow(
        /Security Violation: Write operations are forbidden/
      );
      await expect(query('INSERT INTO bjobs (id) VALUES (\'hack\')')).rejects.toThrow(
        /Security Violation: Write operations are forbidden/
      );
      await expect(query('DROP TABLE bobjects')).rejects.toThrow(
        /Security Violation: Write operations are forbidden/
      );
    });
  });
});
