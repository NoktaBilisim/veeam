import { describe, it, expect } from 'vitest';
import { env } from '@/lib/env';

describe('Environment Configuration (DevOps Baseline)', () => {
  it('AC-13: should have valid default environment variables', () => {
    expect(env.VEEAM_DB_HOST).toBeDefined();
    expect(typeof env.VEEAM_DB_PORT).toBe('number');
    expect(env.VEEAM_DB_PORT).toBeGreaterThan(0);
    expect(env.VEEAM_DB_NAME).toBe('VeeamBackup');
    expect(typeof env.CACHE_TTL_SECONDS).toBe('number');
    expect(typeof env.SLA_TARGET_PERCENT).toBe('number');
    expect(env.SLA_TARGET_PERCENT).toBe(99.0);
  });

  it('should have correct default connection pool settings', () => {
    expect(env.VEEAM_DB_POOL_MAX).toBeLessThanOrEqual(20);
    expect(env.VEEAM_DB_POOL_MAX).toBeGreaterThanOrEqual(1);
    expect(env.VEEAM_DB_TIMEOUT_MS).toBeGreaterThanOrEqual(500);
  });
});
