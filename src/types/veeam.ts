import { z } from 'zod';

// ============================================================================
// Enums & String Literal Types
// ============================================================================

export type JobStatus = 'Success' | 'Warning' | 'Failed' | 'Running' | 'Unknown';

export enum SessionResult {
  SUCCESS = 0,
  WARNING = 1,
  FAILED = 2,
  IN_PROGRESS = -1,
}

export enum JobSessionState {
  STOPPED = 0,
  STARTING = 1,
  WORKING = 3,
  PAUSED = 5,
}

export enum JobTypeCode {
  VMWARE_BACKUP = 0,
  HYPERV_BACKUP = 1,
  BACKUP_COPY = 2,
  TAPE_BACKUP = 5,
  RESTORE = 9,
  VEEAM_AGENT = 24,
  CDP = 41,
  NAS_BACKUP = 65,
}

export type JobType =
  | 'VMware Backup'
  | 'Hyper-V Backup'
  | 'Agent Backup'
  | 'Backup Copy'
  | 'Replication'
  | 'Tape Backup'
  | 'NAS / File Share'
  | 'Continuous Data Protection'
  | string;

export type RpoStatus = 'OK' | 'WARNING' | 'CRITICAL';
export type RepositoryHealth = 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'OFFLINE';
export type RepoHealthStatus = RepositoryHealth;
export type AlertSeverity = 'ERROR' | 'WARNING' | 'INFO';

export const JOB_TYPE_NAMES: Record<number, string> = {
  0: 'VMware Backup',
  1: 'Hyper-V Backup',
  2: 'Backup Copy',
  5: 'Tape Backup',
  9: 'Restore',
  24: 'Agent Backup',
  41: 'Replication',
  65: 'NAS / File Share',
};

export const SESSION_RESULT_NAMES: Record<number, JobStatus> = {
  0: 'Success',
  1: 'Warning',
  2: 'Failed',
  [-1]: 'Running',
};

// ============================================================================
// Domain Models
// ============================================================================

export interface VeeamJob {
  id: string;
  name: string;
  description: string | null;
  type: string | number;
  typeName: string;
  isActive: boolean;
  scheduleEnabled: boolean;
  status?: JobStatus;
  lastSessionId: string | null;
  lastResult: SessionResult | number | null;
  lastResultName: JobStatus | string;
  lastState: JobSessionState | number | null;
  lastRunStart: string | null;
  lastRunEnd: string | null;
  durationSeconds: number;
  totalSizeBytes: number;
  dataSizeBytes: number;
  processedSizeBytes?: number;
  progressPercent: number;
  avgSpeedBps: number;
  nextRun?: string | null;
}

export type Job = VeeamJob;

export interface VeeamTaskSession {
  id: string;
  jobSessionId: string;
  objectName: string;
  status: SessionResult | number | JobStatus;
  statusName: string;
  startTime: string;
  endTime: string | null;
  durationSeconds: number;
  transferSizeBytes: number;
  details: string;
}

export type TaskSession = VeeamTaskSession;

export interface VeeamJobSession {
  id: string;
  jobId: string;
  jobName: string;
  jobType: string | number;
  result: SessionResult | number;
  resultName: JobStatus | string;
  state: JobSessionState | number;
  startTime: string;
  endTime: string | null;
  durationSeconds: number;
  totalSizeBytes: number;
  dataSizeBytes: number;
  progressPercent: number;
  logDetails: string;
}

export type JobSession = VeeamJobSession;

export interface VeeamJobSessionDetail extends VeeamJobSession {
  totalObjects: number;
  successfulObjects: number;
  warningObjects: number;
  failedObjects: number;
  log?: string;
  taskSessions: VeeamTaskSession[];
}

export type JobSessionDetail = VeeamJobSessionDetail;

export interface ProtectedWorkload {
  id: string;
  name: string;
  type: string;
  hostName: string | null;
  jobName: string;
  totalSizeBytes: number;
  lastBackupTime: string | null;
  restorePointCount: number;
  hasImmutableBackup: boolean;
  rpoStatus: RpoStatus;
  hoursSinceLastBackup: number | null;
}

export interface BackupRepository {
  id: string;
  name: string;
  path: string;
  capacityBytes: number;
  freeSpaceBytes: number;
  usedSpaceBytes: number;
  usagePercent: number;
  isSobr: boolean;
  status: number;
  healthStatus: RepositoryHealth;
}

export interface OverviewSummary {
  totalJobs: number;
  activeJobs: number;
  totalSessions: number;
  successfulSessions: number;
  warningSessions: number;
  failedSessions: number;
  runningSessions: number;
  totalTransferredBytes: number;
  successRatePercent: number;
  slaTargetPercent: number;
  totalWorkloads: number;
  protectedWorkloadsCount: number;
  unprotectedWorkloadsCount: number;
  totalBackupStorageBytes: number;
  usedBackupStorageBytes: number;
  freeBackupStorageBytes: number;
  storageUsagePercent: number;
}

export interface RecentAlertItem {
  id: string;
  sessionId: string;
  jobId: string;
  jobName: string;
  jobType: string | number;
  startTime: string;
  endTime: string | null;
  timestamp?: string;
  result: SessionResult | number;
  severity: AlertSeverity;
  message: string;
  durationSeconds: number;
  dataSizeBytes: number;
}

export type RecentAlert = RecentAlertItem;

export interface HourlyTrendItem {
  timestamp: string;
  label: string;
  hour?: string;
  success: number;
  warning: number;
  failed: number;
  transferredBytes: number;
}

export type HourlyTrend = HourlyTrendItem;

export interface OverviewResponse {
  summary: OverviewSummary;
  recentAlerts: RecentAlertItem[];
  hourlyTrend: HourlyTrendItem[];
}

export type OverviewData = OverviewResponse;

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type Pagination = PaginationMeta;

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface HealthResponse {
  status: 'UP' | 'DEGRADED' | 'DOWN';
  timestamp: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  dbConnected: boolean;
  dbLatencyMs: number;
  cacheHitRatio: number;
  database?: {
    connected: boolean;
    poolMax: number;
    activeConnections?: number;
    idleConnections?: number;
  };
  cache?: {
    ttlSeconds: number;
    size: number;
    hits: number;
    misses: number;
  };
  sla?: {
    targetPercent: number;
  };
}

export type HealthStatus = HealthResponse;

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// ============================================================================
// Zod Validation Schemas
// ============================================================================

export const overviewQuerySchema = z.object({
  range: z.enum(['24h', '7d', '30d']).default('24h'),
});

export type OverviewQuery = z.infer<typeof overviewQuerySchema>;

export const jobsQuerySchema = z.object({
  status: z.enum(['all', 'success', 'warning', 'failed', 'running', 'Success', 'Warning', 'Failed', 'Running']).default('all'),
  search: z.string().max(100).optional().default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type JobsQuery = z.infer<typeof jobsQuerySchema>;

export const sessionParamsSchema = z.object({
  id: z.string().uuid('Session ID must be a valid UUID format'),
});

export type SessionParams = z.infer<typeof sessionParamsSchema>;

export const workloadsQuerySchema = z.object({
  rpoViolation: z
    .preprocess((val) => {
      if (typeof val === 'string') {
        return val.toLowerCase() === 'true' || val === '1';
      }
      return Boolean(val);
    }, z.boolean())
    .optional()
    .default(false),
  search: z.string().max(100).optional().default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type WorkloadsQuery = z.infer<typeof workloadsQuerySchema>;

export const repositoriesQuerySchema = z.object({
  search: z.string().max(100).optional().default(''),
});

export type RepositoriesQuery = z.infer<typeof repositoriesQuerySchema>;
