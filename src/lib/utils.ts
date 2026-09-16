import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { RepositoryHealth, RpoStatus } from '@/types/veeam';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Format raw bytes into human readable binary unit strings (B, KB, MB, GB, TB, PB).
 */
export function formatBytes(bytes: number, decimals = 2): string {
  if (isNaN(bytes) || bytes === 0) return '0 B';
  if (bytes < 0) return `-${formatBytes(Math.abs(bytes), decimals)}`;

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const index = Math.min(i, sizes.length - 1);

  const value = bytes / Math.pow(k, index);
  return `${parseFloat(value.toFixed(dm))} ${sizes[index]}`;
}

/**
 * Format duration in seconds into human-readable string (e.g., "45s", "2m 0s", "1h 1m 5s").
 */
export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0 || isNaN(seconds)) return '0s';

  const s = Math.floor(seconds % 60);
  const m = Math.floor((seconds / 60) % 60);
  const h = Math.floor(seconds / 3600);

  const parts: string[] = [];
  if (h > 0) {
    parts.push(`${h}h`);
    parts.push(`${m}m`);
    parts.push(`${s}s`);
  } else if (m > 0) {
    parts.push(`${m}m`);
    parts.push(`${s}s`);
  } else {
    parts.push(`${s}s`);
  }

  return parts.join(' ');
}

/**
 * Format timestamp into relative time string (e.g., "5m ago", "2h ago", "3d ago").
 */
export function formatRelativeTime(date: Date | string | number | null | undefined): string {
  if (!date) return 'Never';

  const timestamp = typeof date === 'string' || typeof date === 'number' ? new Date(date).getTime() : date.getTime();
  if (isNaN(timestamp)) return 'Invalid Date';

  const now = Date.now();
  const diffSeconds = Math.floor((now - timestamp) / 1000);

  if (diffSeconds < 5) return 'just now';
  if (diffSeconds < 60) return `${diffSeconds}s ago`;

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

/**
 * Calculate job session success rate percentage.
 */
export function calculateSuccessRate(successful: number, total: number): number {
  if (!total || total <= 0) return 100;
  if (!successful || successful <= 0) return 0;
  return Number(((successful / total) * 100).toFixed(1));
}

/**
 * Calculate RPO compliance status based on last backup timestamp.
 * - OK: Backup taken within last 24 hours
 * - WARNING: Backup taken between 24 and 48 hours ago
 * - CRITICAL: Backup older than 48 hours or never backed up
 */
export function calculateRpoStatus(lastBackupTime: Date | string | null | undefined): {
  status: RpoStatus;
  hoursSinceLastBackup: number;
} {
  if (!lastBackupTime) {
    return {
      status: 'CRITICAL',
      hoursSinceLastBackup: Infinity,
    };
  }

  const date = typeof lastBackupTime === 'string' ? new Date(lastBackupTime) : lastBackupTime;
  const timestamp = date.getTime();

  if (isNaN(timestamp)) {
    return {
      status: 'CRITICAL',
      hoursSinceLastBackup: Infinity,
    };
  }

  const now = Date.now();
  const diffHours = Number(((now - timestamp) / (1000 * 60 * 60)).toFixed(1));

  if (diffHours < 24) {
    return { status: 'OK', hoursSinceLastBackup: Math.max(0, diffHours) };
  } else if (diffHours <= 48) {
    return { status: 'WARNING', hoursSinceLastBackup: diffHours };
  } else {
    return { status: 'CRITICAL', hoursSinceLastBackup: diffHours };
  }
}

/**
 * Calculate storage health category based on percentage used.
 * - < 85%: HEALTHY
 * - 85% - 94.9%: WARNING
 * - >= 95%: CRITICAL
 */
export function calculateStorageHealth(usagePercent: number): RepositoryHealth {
  if (isNaN(usagePercent) || usagePercent < 0) return 'HEALTHY';
  if (usagePercent >= 95) return 'CRITICAL';
  if (usagePercent >= 85) return 'WARNING';
  return 'HEALTHY';
}
