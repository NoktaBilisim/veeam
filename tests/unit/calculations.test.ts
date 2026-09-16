import { describe, it, expect } from 'vitest';
import {
  formatBytes,
  formatDuration,
  formatRelativeTime,
  calculateSuccessRate,
  calculateRpoStatus,
  calculateStorageHealth,
} from '@/lib/utils';

describe('Utility & Calculation Functions', () => {
  describe('formatBytes', () => {
    it('AC-3: should format raw bytes into standard human units', () => {
      expect(formatBytes(0)).toBe('0 B');
      expect(formatBytes(1024)).toBe('1 KB');
      expect(formatBytes(1048576)).toBe('1 MB');
      expect(formatBytes(1073741824)).toBe('1 GB');
      expect(formatBytes(1099511627776)).toBe('1 TB');
      expect(formatBytes(1125899906842624)).toBe('1 PB');
    });

    it('AC-3: should respect custom decimal points', () => {
      expect(formatBytes(1536, 1)).toBe('1.5 KB');
      expect(formatBytes(1073741824000, 2)).toBe('1000 GB');
    });
  });

  describe('formatDuration', () => {
    it('AC-3: should format seconds into readable duration components', () => {
      expect(formatDuration(0)).toBe('0s');
      expect(formatDuration(45)).toBe('45s');
      expect(formatDuration(120)).toBe('2m 0s');
      expect(formatDuration(3665)).toBe('1h 1m 5s');
      expect(formatDuration(7200)).toBe('2h 0m 0s');
    });
  });

  describe('calculateSuccessRate', () => {
    it('AC-2: should calculate success percentage correctly', () => {
      expect(calculateSuccessRate(95, 100)).toBe(95);
      expect(calculateSuccessRate(42, 45)).toBe(93.3);
      expect(calculateSuccessRate(0, 10)).toBe(0);
      expect(calculateSuccessRate(10, 0)).toBe(100);
    });
  });

  describe('calculateRpoStatus', () => {
    const now = new Date();

    it('AC-5: should return OK for backups taken within 24 hours', () => {
      const recentBackup = new Date(now.getTime() - 2 * 3600 * 1000); // 2 hours ago
      const result = calculateRpoStatus(recentBackup);
      expect(result.status).toBe('OK');
      expect(result.hoursSinceLastBackup).toBe(2);
    });

    it('AC-5: should return WARNING for backups taken between 24 and 48 hours ago', () => {
      const warningBackup = new Date(now.getTime() - 36 * 3600 * 1000); // 36 hours ago
      const result = calculateRpoStatus(warningBackup);
      expect(result.status).toBe('WARNING');
      expect(result.hoursSinceLastBackup).toBe(36);
    });

    it('AC-5: should return CRITICAL for backups older than 48 hours or missing', () => {
      const oldBackup = new Date(now.getTime() - 72 * 3600 * 1000); // 72 hours ago
      expect(calculateRpoStatus(oldBackup).status).toBe('CRITICAL');
      expect(calculateRpoStatus(null).status).toBe('CRITICAL');
      expect(calculateRpoStatus(undefined).status).toBe('CRITICAL');
    });
  });

  describe('calculateStorageHealth', () => {
    it('AC-6: should categorize storage usage thresholds correctly', () => {
      expect(calculateStorageHealth(65.0)).toBe('HEALTHY');
      expect(calculateStorageHealth(84.9)).toBe('HEALTHY');
      expect(calculateStorageHealth(85.0)).toBe('WARNING');
      expect(calculateStorageHealth(94.9)).toBe('WARNING');
      expect(calculateStorageHealth(95.0)).toBe('CRITICAL');
      expect(calculateStorageHealth(99.9)).toBe('CRITICAL');
    });
  });

  describe('formatRelativeTime', () => {
    it('should format timestamps into relative strings', () => {
      expect(formatRelativeTime(null)).toBe('Never');
      expect(formatRelativeTime(new Date(Date.now() - 3000))).toBe('just now');
      expect(formatRelativeTime(new Date(Date.now() - 30000))).toBe('30s ago');
      expect(formatRelativeTime(new Date(Date.now() - 10 * 60 * 1000))).toBe('10m ago');
      expect(formatRelativeTime(new Date(Date.now() - 3 * 3600 * 1000))).toBe('3h ago');
      expect(formatRelativeTime(new Date(Date.now() - 48 * 3600 * 1000))).toBe('2d ago');
    });
  });
});
