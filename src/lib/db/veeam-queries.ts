import { query, checkDbHealth } from './client';
import { env } from '@/lib/env';
import {
  VeeamJob,
  VeeamJobSessionDetail,
  ProtectedWorkload,
  BackupRepository,
  OverviewResponse,
  PaginatedResponse,
  JOB_TYPE_NAMES,
  SESSION_RESULT_NAMES,
  AlertSeverity,
  RpoStatus,
  RepositoryHealth,
} from '@/types/veeam';
import {
  getMockOverviewData,
  getMockJobs,
  getMockSessionById,
  getMockWorkloads,
  getMockRepositories,
} from './mock-data';
import { sanitizeLogMessage } from '../sanitizer';
import { calculateRpoStatus, calculateStorageHealth } from '../utils';

/**
 * DB Row Interfaces for Strict Typing
 */
interface OverviewKpiRow {
  total_jobs: string | number;
  active_jobs: string | number;
  total_sessions: string | number;
  successful_sessions: string | number;
  warning_sessions: string | number;
  failed_sessions: string | number;
  running_sessions: string | number;
  total_transferred_bytes: string | number;
  success_rate_percent: string | number;
  total_workloads: string | number;
  protected_workloads: string | number;
  unprotected_workloads: string | number;
  total_capacity_bytes: string | number;
  total_used_bytes: string | number;
  total_free_bytes: string | number;
  storage_usage_percent: string | number;
}

interface AlertRow {
  session_id: string;
  job_id: string;
  job_name: string;
  job_type: number;
  start_time: string | Date;
  end_time: string | Date | null;
  result: number;
  severity: AlertSeverity;
  message: string;
  duration_seconds: number;
  data_size_bytes: number;
}

interface TrendRow {
  timestamp: string;
  label: string;
  success: number;
  warning: number;
  failed: number;
  transferred_bytes: string | number;
}

interface JobRow {
  id: string;
  name: string;
  description: string | null;
  type: number;
  is_active: boolean;
  schedule_enabled: boolean;
  last_session_id: string | null;
  last_result: number | null;
  last_state: number | null;
  last_run_start: string | Date | null;
  last_run_end: string | Date | null;
  duration_seconds: number;
  total_size_bytes: string | number;
  data_size_bytes: string | number;
  progress_percent: number;
  avg_speed_bps: string | number;
}

interface CountRow {
  total: number;
}

interface SessionDetailRow {
  id: string;
  job_id: string;
  job_name: string;
  job_type: number;
  result: number;
  state: number;
  start_time: string | Date;
  end_time: string | Date | null;
  duration_seconds: number;
  total_size_bytes: string | number;
  data_size_bytes: string | number;
  progress_percent: number;
  log_details: string;
  total_tasks: number;
  successful_tasks: number;
  warning_tasks: number;
  failed_tasks: number;
}

interface TaskSessionRow {
  id: string;
  job_session_id: string;
  object_name: string;
  status: number;
  start_time: string | Date;
  end_time: string | Date | null;
  duration_seconds: number;
  transfer_size_bytes: string | number;
  details: string;
}

interface WorkloadRow {
  id: string;
  name: string;
  type: string;
  host_name: string;
  job_name: string | null;
  total_size_bytes: string | number;
  last_backup_time: string | Date | null;
  restore_point_count: number;
  has_immutable_backup: boolean;
  rpo_status: RpoStatus;
  hours_since_last_backup: number | null;
}

interface RepositoryRow {
  id: string;
  name: string;
  path: string;
  capacity_bytes: string | number;
  free_space_bytes: string | number;
  used_space_bytes: string | number;
  usage_percent: string | number;
  is_sobr: boolean;
  status: number;
  health_status: RepositoryHealth;
}

/**
 * Helper to determine if we should fall back to mock data
 */
async function shouldUseFallback(): Promise<boolean> {
  if (env.MOCK_DATA_FALLBACK) {
    return true;
  }
  const health = await checkDbHealth();
  return !health.connected;
}

// ============================================================================
// 1. Overview KPI Query
// ============================================================================

export async function getOverviewData(range: '24h' | '7d' | '30d' = '24h'): Promise<OverviewResponse> {
  const isFallback = await shouldUseFallback();
  if (isFallback) {
    return getMockOverviewData(range);
  }

  try {
    const intervalMap = {
      '24h': '24 hours',
      '7d': '7 days',
      '30d': '30 days',
    };
    const interval = intervalMap[range] || '24 hours';

    // 1. Overview KPI Query
    const kpiSql = `
      WITH time_window AS (
          SELECT (NOW() - $1::interval) AS start_time
      ),
      session_stats AS (
          SELECT
              COUNT(*)::bigint AS total_sessions,
              COUNT(CASE WHEN s.result = 0 THEN 1 END)::bigint AS successful_sessions,
              COUNT(CASE WHEN s.result = 1 THEN 1 END)::bigint AS warning_sessions,
              COUNT(CASE WHEN s.result = 2 THEN 1 END)::bigint AS failed_sessions,
              COUNT(CASE WHEN s.result = -1 OR s.result IS NULL OR s.state = 3 THEN 1 END)::bigint AS running_sessions,
              COALESCE(SUM(s.data_size_bytes), 0)::bigint AS total_transferred_bytes
          FROM bjob_sessions s
          CROSS JOIN time_window tw
          WHERE s.creation_time >= tw.start_time
      ),
      job_stats AS (
          SELECT
              COUNT(*)::bigint AS total_jobs,
              COUNT(CASE WHEN is_active = TRUE THEN 1 END)::bigint AS active_jobs
          FROM bjobs
      ),
      workload_stats AS (
          SELECT
              COUNT(DISTINCT obj.id)::bigint AS total_workloads,
              COUNT(DISTINCT CASE
                  WHEN bp_max.last_point >= (NOW() - INTERVAL '24 hours') THEN obj.id
              END)::bigint AS protected_workloads,
              COUNT(DISTINCT CASE
                  WHEN bp_max.last_point < (NOW() - INTERVAL '24 hours') OR bp_max.last_point IS NULL THEN obj.id
              END)::bigint AS unprotected_workloads
          FROM bbackup_objects obj
          LEFT JOIN (
              SELECT backup_object_id, MAX(creation_time) AS last_point
              FROM bbackup_points
              GROUP BY backup_object_id
          ) bp_max ON obj.id = bp_max.backup_object_id
      ),
      repo_stats AS (
          SELECT
              COALESCE(SUM(capacity_bytes), 0)::bigint AS total_capacity_bytes,
              COALESCE(SUM(used_space_bytes), 0)::bigint AS total_used_bytes,
              COALESCE(SUM(free_space_bytes), 0)::bigint AS total_free_bytes
          FROM backup_repositories
          WHERE status != 2
      )
      SELECT
          js.total_jobs,
          js.active_jobs,
          ss.total_sessions,
          ss.successful_sessions,
          ss.warning_sessions,
          ss.failed_sessions,
          ss.running_sessions,
          ss.total_transferred_bytes,
          CASE
              WHEN (ss.successful_sessions + ss.warning_sessions + ss.failed_sessions) > 0
              THEN ROUND(((ss.successful_sessions::numeric / (ss.successful_sessions + ss.warning_sessions + ss.failed_sessions)::numeric) * 100), 2)
              ELSE 100.00
          END AS success_rate_percent,
          ws.total_workloads,
          ws.protected_workloads,
          ws.unprotected_workloads,
          rs.total_capacity_bytes,
          rs.total_used_bytes,
          rs.total_free_bytes,
          CASE
              WHEN rs.total_capacity_bytes > 0
              THEN ROUND(((rs.total_used_bytes::numeric / rs.total_capacity_bytes::numeric) * 100), 2)
              ELSE 0.00
          END AS storage_usage_percent
      FROM job_stats js
      CROSS JOIN session_stats ss
      CROSS JOIN workload_stats ws
      CROSS JOIN repo_stats rs;
    `;

    // 2. Recent Alerts Query
    const alertsSql = `
      SELECT
          s.id AS session_id,
          s.job_id,
          j.name AS job_name,
          j.type AS job_type,
          s.creation_time AS start_time,
          s.end_time,
          s.result,
          CASE
              WHEN s.result = 2 THEN 'ERROR'
              WHEN s.result = 1 THEN 'WARNING'
              ELSE 'INFO'
          END AS severity,
          COALESCE(s.log_details, 'No error details recorded.') AS message,
          s.duration_seconds,
          s.data_size_bytes
      FROM bjob_sessions s
      INNER JOIN bjobs j ON s.job_id = j.id
      WHERE s.result IN (1, 2)
      ORDER BY s.creation_time DESC
      LIMIT 10;
    `;

    // 3. Hourly Trend Query
    const trendSql = `
      WITH time_slots AS (
          SELECT generate_series(
              date_trunc('hour', NOW() - $1::interval),
              date_trunc('hour', NOW()),
              CASE WHEN $1 = '24 hours' THEN '1 hour'::interval ELSE '1 day'::interval END
          ) AS slot_start
      ),
      session_aggregated AS (
          SELECT
              date_trunc('hour', creation_time) AS hour_slot,
              COUNT(CASE WHEN result = 0 THEN 1 END)::int AS success_count,
              COUNT(CASE WHEN result = 1 THEN 1 END)::int AS warning_count,
              COUNT(CASE WHEN result = 2 THEN 1 END)::int AS failed_count,
              COALESCE(SUM(data_size_bytes), 0)::bigint AS transferred_bytes
          FROM bjob_sessions
          WHERE creation_time >= (NOW() - $1::interval)
          GROUP BY date_trunc('hour', creation_time)
      )
      SELECT
          TO_CHAR(ts.slot_start, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS timestamp,
          TO_CHAR(ts.slot_start, 'HH24:00') AS label,
          COALESCE(sa.success_count, 0)::int AS success,
          COALESCE(sa.warning_count, 0)::int AS warning,
          COALESCE(sa.failed_count, 0)::int AS failed,
          COALESCE(sa.transferred_bytes, 0)::bigint AS transferred_bytes
      FROM time_slots ts
      LEFT JOIN session_aggregated sa ON ts.slot_start = sa.hour_slot
      ORDER BY ts.slot_start ASC;
    `;

    const [kpiRows, alertRows, trendRows] = await Promise.all([
      query<OverviewKpiRow>(kpiSql, [interval]),
      query<AlertRow>(alertsSql),
      query<TrendRow>(trendSql, [interval]),
    ]);

    const kpi = kpiRows[0] || ({} as Partial<OverviewKpiRow>);

    return {
      summary: {
        totalJobs: Number(kpi.total_jobs || 0),
        activeJobs: Number(kpi.active_jobs || 0),
        totalSessions: Number(kpi.total_sessions || 0),
        successfulSessions: Number(kpi.successful_sessions || 0),
        warningSessions: Number(kpi.warning_sessions || 0),
        failedSessions: Number(kpi.failed_sessions || 0),
        runningSessions: Number(kpi.running_sessions || 0),
        totalTransferredBytes: Number(kpi.total_transferred_bytes || 0),
        successRatePercent: Number(kpi.success_rate_percent || 100),
        slaTargetPercent: env.SLA_TARGET_PERCENT,
        totalWorkloads: Number(kpi.total_workloads || 0),
        protectedWorkloadsCount: Number(kpi.protected_workloads || 0),
        unprotectedWorkloadsCount: Number(kpi.unprotected_workloads || 0),
        totalBackupStorageBytes: Number(kpi.total_capacity_bytes || 0),
        usedBackupStorageBytes: Number(kpi.total_used_bytes || 0),
        freeBackupStorageBytes: Number(kpi.total_free_bytes || 0),
        storageUsagePercent: Number(kpi.storage_usage_percent || 0),
      },
      recentAlerts: alertRows.map((r: AlertRow) => ({
        id: `alert-${r.session_id}`,
        sessionId: r.session_id,
        jobId: r.job_id,
        jobName: r.job_name,
        jobType: JOB_TYPE_NAMES[r.job_type] || String(r.job_type),
        startTime: r.start_time ? new Date(r.start_time).toISOString() : '',
        endTime: r.end_time ? new Date(r.end_time).toISOString() : null,
        timestamp: r.start_time ? new Date(r.start_time).toISOString() : '',
        result: r.result,
        severity: r.severity,
        message: sanitizeLogMessage(r.message),
        durationSeconds: Number(r.duration_seconds || 0),
        dataSizeBytes: Number(r.data_size_bytes || 0),
      })),
      hourlyTrend: trendRows.map((r: TrendRow) => ({
        timestamp: r.timestamp,
        label: r.label,
        hour: r.label,
        success: Number(r.success || 0),
        warning: Number(r.warning || 0),
        failed: Number(r.failed || 0),
        transferredBytes: Number(r.transferred_bytes || 0),
      })),
    };
  } catch {
    return getMockOverviewData(range);
  }
}

// ============================================================================
// 2. Jobs List Query
// ============================================================================

export async function getJobs(filters: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedResponse<VeeamJob>> {
  const isFallback = await shouldUseFallback();
  if (isFallback) {
    return getMockJobs(filters);
  }

  try {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    const searchTerm = filters.search ? `%${filters.search}%` : null;

    let statusCode: number | null = null;
    if (filters.status && filters.status.toLowerCase() !== 'all') {
      const s = filters.status.toLowerCase();
      if (s === 'success') statusCode = 0;
      else if (s === 'warning') statusCode = 1;
      else if (s === 'failed') statusCode = 2;
      else if (s === 'running') statusCode = -1;
    }

    const dataSql = `
      SELECT
          j.id,
          j.name,
          j.description,
          j.type,
          j.is_active,
          j.schedule_enabled,
          latest_sess.id AS last_session_id,
          latest_sess.result AS last_result,
          latest_sess.state AS last_state,
          latest_sess.creation_time AS last_run_start,
          latest_sess.end_time AS last_run_end,
          COALESCE(latest_sess.duration_seconds, 0) AS duration_seconds,
          COALESCE(latest_sess.total_size_bytes, 0) AS total_size_bytes,
          COALESCE(latest_sess.data_size_bytes, 0) AS data_size_bytes,
          COALESCE(latest_sess.progress_percent, 0) AS progress_percent,
          CASE
              WHEN latest_sess.duration_seconds > 0
              THEN ROUND(latest_sess.data_size_bytes / latest_sess.duration_seconds)
              ELSE 0
          END AS avg_speed_bps
      FROM bjobs j
      LEFT JOIN LATERAL (
          SELECT
              s.id,
              s.result,
              s.state,
              s.creation_time,
              s.end_time,
              s.duration_seconds,
              s.total_size_bytes,
              s.data_size_bytes,
              s.progress_percent
          FROM bjob_sessions s
          WHERE s.job_id = j.id
          ORDER BY s.creation_time DESC
          LIMIT 1
      ) latest_sess ON TRUE
      WHERE
          ($1::text IS NULL OR j.name ILIKE $1)
          AND ($2::int IS NULL OR latest_sess.result = $2)
      ORDER BY j.is_active DESC, latest_sess.creation_time DESC NULLS LAST
      LIMIT $3 OFFSET $4;
    `;

    const countSql = `
      SELECT COUNT(*)::int AS total
      FROM bjobs j
      LEFT JOIN LATERAL (
          SELECT s.result
          FROM bjob_sessions s
          WHERE s.job_id = j.id
          ORDER BY s.creation_time DESC
          LIMIT 1
      ) latest_sess ON TRUE
      WHERE
          ($1::text IS NULL OR j.name ILIKE $1)
          AND ($2::int IS NULL OR latest_sess.result = $2);
    `;

    const [rows, countRows] = await Promise.all([
      query<JobRow>(dataSql, [searchTerm, statusCode, limit, offset]),
      query<CountRow>(countSql, [searchTerm, statusCode]),
    ]);

    const total = Number(countRows[0]?.total || 0);
    const totalPages = Math.ceil(total / limit) || 1;

    const data: VeeamJob[] = rows.map((r: JobRow) => {
      const typeNum = Number(r.type);
      const resultNum = r.last_result !== null ? Number(r.last_result) : null;
      const statusName = resultNum !== null ? SESSION_RESULT_NAMES[resultNum] || 'Unknown' : 'Unknown';

      return {
        id: r.id,
        name: r.name,
        description: r.description,
        type: typeNum,
        typeName: JOB_TYPE_NAMES[typeNum] || 'Other',
        isActive: Boolean(r.is_active),
        scheduleEnabled: Boolean(r.schedule_enabled),
        status: statusName,
        lastSessionId: r.last_session_id,
        lastResult: resultNum,
        lastResultName: statusName,
        lastState: r.last_state !== null ? Number(r.last_state) : null,
        lastRunStart: r.last_run_start ? new Date(r.last_run_start).toISOString() : null,
        lastRunEnd: r.last_run_end ? new Date(r.last_run_end).toISOString() : null,
        durationSeconds: Number(r.duration_seconds || 0),
        totalSizeBytes: Number(r.total_size_bytes || 0),
        dataSizeBytes: Number(r.data_size_bytes || 0),
        processedSizeBytes: Number(r.total_size_bytes || 0),
        progressPercent: Number(r.progress_percent || 0),
        avgSpeedBps: Number(r.avg_speed_bps || 0),
      };
    });

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  } catch {
    return getMockJobs(filters);
  }
}

// ============================================================================
// 3. Session Detail Query
// ============================================================================

export async function getSessionById(id: string): Promise<VeeamJobSessionDetail | null> {
  const isFallback = await shouldUseFallback();
  if (isFallback) {
    return getMockSessionById(id);
  }

  try {
    const sessionSql = `
      SELECT
          s.id,
          s.job_id,
          j.name AS job_name,
          j.type AS job_type,
          s.result,
          s.state,
          s.creation_time AS start_time,
          s.end_time,
          s.duration_seconds,
          s.total_size_bytes,
          s.data_size_bytes,
          s.progress_percent,
          COALESCE(s.log_details, '') AS log_details,
          COUNT(t.id)::int AS total_tasks,
          COUNT(CASE WHEN t.status = 0 THEN 1 END)::int AS successful_tasks,
          COUNT(CASE WHEN t.status = 1 THEN 1 END)::int AS warning_tasks,
          COUNT(CASE WHEN t.status = 2 THEN 1 END)::int AS failed_tasks
      FROM bjob_sessions s
      INNER JOIN bjobs j ON s.job_id = j.id
      LEFT JOIN btask_sessions t ON t.job_session_id = s.id
      WHERE s.id = $1::uuid
      GROUP BY s.id, s.job_id, j.name, j.type, s.result, s.state, s.creation_time, s.end_time,
               s.duration_seconds, s.total_size_bytes, s.data_size_bytes, s.progress_percent, s.log_details;
    `;

    const tasksSql = `
      SELECT
          t.id,
          t.job_session_id,
          t.object_name,
          t.status,
          t.start_time,
          t.end_time,
          t.duration_seconds,
          t.transfer_size_bytes,
          COALESCE(t.details, '') AS details
      FROM btask_sessions t
      WHERE t.job_session_id = $1::uuid
      ORDER BY t.status DESC, t.start_time ASC;
    `;

    const [sessRows, taskRows] = await Promise.all([
      query<SessionDetailRow>(sessionSql, [id]),
      query<TaskSessionRow>(tasksSql, [id]),
    ]);

    if (!sessRows.length) {
      return getMockSessionById(id);
    }

    const sess = sessRows[0];
    const resultNum = Number(sess.result);
    const sanitizedLog = sanitizeLogMessage(sess.log_details);

    return {
      id: sess.id,
      jobId: sess.job_id,
      jobName: sess.job_name,
      jobType: Number(sess.job_type),
      result: resultNum,
      resultName: SESSION_RESULT_NAMES[resultNum] || 'Unknown',
      state: Number(sess.state),
      startTime: sess.start_time ? new Date(sess.start_time).toISOString() : '',
      endTime: sess.end_time ? new Date(sess.end_time).toISOString() : null,
      durationSeconds: Number(sess.duration_seconds || 0),
      totalSizeBytes: Number(sess.total_size_bytes || 0),
      dataSizeBytes: Number(sess.data_size_bytes || 0),
      progressPercent: Number(sess.progress_percent || 0),
      logDetails: sanitizedLog,
      log: sanitizedLog,
      totalObjects: Number(sess.total_tasks || 0),
      successfulObjects: Number(sess.successful_tasks || 0),
      warningObjects: Number(sess.warning_tasks || 0),
      failedObjects: Number(sess.failed_tasks || 0),
      taskSessions: taskRows.map((t: TaskSessionRow) => {
        const taskStatus = Number(t.status);
        return {
          id: t.id,
          jobSessionId: t.job_session_id,
          objectName: t.object_name,
          status: taskStatus,
          statusName: SESSION_RESULT_NAMES[taskStatus] || 'Unknown',
          startTime: t.start_time ? new Date(t.start_time).toISOString() : '',
          endTime: t.end_time ? new Date(t.end_time).toISOString() : null,
          durationSeconds: Number(t.duration_seconds || 0),
          transferSizeBytes: Number(t.transfer_size_bytes || 0),
          details: sanitizeLogMessage(t.details),
        };
      }),
    };
  } catch {
    return getMockSessionById(id);
  }
}

// ============================================================================
// 4. Workloads Query
// ============================================================================

export async function getWorkloads(filters: {
  rpoViolationOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedResponse<ProtectedWorkload>> {
  const isFallback = await shouldUseFallback();
  if (isFallback) {
    return getMockWorkloads(filters);
  }

  try {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 50));
    const offset = (page - 1) * limit;

    const searchTerm = filters.search ? `%${filters.search}%` : null;
    const rpoViolation = Boolean(filters.rpoViolationOnly);

    const listSql = `
      WITH workload_rp AS (
          SELECT
              obj.id,
              obj.name,
              obj.type,
              obj.host_name,
              j.name AS job_name,
              obj.total_size_bytes,
              MAX(bp.creation_time) AS last_backup_time,
              COUNT(bp.id)::int AS restore_point_count,
              BOOL_OR(bp.is_immutable) AS has_immutable_backup
          FROM bbackup_objects obj
          LEFT JOIN bjobs j ON obj.job_id = j.id
          LEFT JOIN bbackup_points bp ON obj.id = bp.backup_object_id
          GROUP BY obj.id, obj.name, obj.type, obj.host_name, j.name, obj.total_size_bytes
      )
      SELECT
          w.id,
          w.name,
          w.type,
          w.host_name,
          COALESCE(w.job_name, 'Unassigned') AS job_name,
          w.total_size_bytes,
          w.last_backup_time,
          w.restore_point_count,
          COALESCE(w.has_immutable_backup, false) AS has_immutable_backup,
          CASE
              WHEN w.last_backup_time IS NULL THEN 'CRITICAL'
              WHEN w.last_backup_time >= (NOW() - INTERVAL '24 hours') THEN 'OK'
              WHEN w.last_backup_time >= (NOW() - INTERVAL '48 hours') THEN 'WARNING'
              ELSE 'CRITICAL'
          END AS rpo_status,
          CASE
              WHEN w.last_backup_time IS NOT NULL
              THEN ROUND(EXTRACT(EPOCH FROM (NOW() - w.last_backup_time)) / 3600, 1)
              ELSE NULL
          END AS hours_since_last_backup
      FROM workload_rp w
      WHERE
          ($1::text IS NULL OR w.name ILIKE $1 OR w.job_name ILIKE $1)
          AND (
              $2::boolean = FALSE OR
              (w.last_backup_time IS NULL OR w.last_backup_time < (NOW() - INTERVAL '24 hours'))
          )
      ORDER BY
          CASE
              WHEN w.last_backup_time IS NULL THEN 1
              WHEN w.last_backup_time < (NOW() - INTERVAL '24 hours') THEN 2
              ELSE 3
          END ASC,
          w.last_backup_time ASC NULLS FIRST
      LIMIT $3 OFFSET $4;
    `;

    const countSql = `
      WITH workload_rp AS (
          SELECT
              obj.id,
              obj.name,
              j.name AS job_name,
              MAX(bp.creation_time) AS last_backup_time
          FROM bbackup_objects obj
          LEFT JOIN bjobs j ON obj.job_id = j.id
          LEFT JOIN bbackup_points bp ON obj.id = bp.backup_object_id
          GROUP BY obj.id, obj.name, j.name
      )
      SELECT COUNT(*)::int AS total
      FROM workload_rp w
      WHERE
          ($1::text IS NULL OR w.name ILIKE $1 OR w.job_name ILIKE $1)
          AND (
              $2::boolean = FALSE OR
              (w.last_backup_time IS NULL OR w.last_backup_time < (NOW() - INTERVAL '24 hours'))
          );
    `;

    const [rows, countRows] = await Promise.all([
      query<WorkloadRow>(listSql, [searchTerm, rpoViolation, limit, offset]),
      query<CountRow>(countSql, [searchTerm, rpoViolation]),
    ]);

    const total = Number(countRows[0]?.total || 0);
    const totalPages = Math.ceil(total / limit) || 1;

    const data: ProtectedWorkload[] = rows.map((r: WorkloadRow) => {
      const lastBackupIso = r.last_backup_time ? new Date(r.last_backup_time).toISOString() : null;
      const { status } = calculateRpoStatus(lastBackupIso);

      return {
        id: r.id,
        name: r.name,
        type: r.type,
        hostName: r.host_name,
        jobName: r.job_name || 'Unassigned',
        totalSizeBytes: Number(r.total_size_bytes || 0),
        lastBackupTime: lastBackupIso,
        restorePointCount: Number(r.restore_point_count || 0),
        hasImmutableBackup: Boolean(r.has_immutable_backup),
        rpoStatus: r.rpo_status || status,
        hoursSinceLastBackup: r.hours_since_last_backup !== null ? Number(r.hours_since_last_backup) : null,
      };
    });

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  } catch {
    return getMockWorkloads(filters);
  }
}

// ============================================================================
// 5. Repositories Query
// ============================================================================

export async function getRepositories(): Promise<BackupRepository[]> {
  const isFallback = await shouldUseFallback();
  if (isFallback) {
    return getMockRepositories();
  }

  try {
    const sql = `
      SELECT
          id,
          name,
          path,
          capacity_bytes,
          free_space_bytes,
          used_space_bytes,
          CASE
              WHEN capacity_bytes > 0
              THEN ROUND(((used_space_bytes::numeric / capacity_bytes::numeric) * 100), 1)
              ELSE 0.0
          END AS usage_percent,
          is_sobr,
          status,
          CASE
              WHEN status = 2 THEN 'OFFLINE'
              WHEN (used_space_bytes::numeric / NULLIF(capacity_bytes, 0)::numeric) >= 0.95 THEN 'CRITICAL'
              WHEN (used_space_bytes::numeric / NULLIF(capacity_bytes, 0)::numeric) >= 0.85 THEN 'WARNING'
              ELSE 'HEALTHY'
          END AS health_status
      FROM backup_repositories
      ORDER BY usage_percent DESC, name ASC;
    `;

    const rows = await query<RepositoryRow>(sql);

    return rows.map((r: RepositoryRow) => {
      const usagePercent = Number(r.usage_percent || 0);
      return {
        id: r.id,
        name: r.name,
        path: r.path,
        capacityBytes: Number(r.capacity_bytes || 0),
        freeSpaceBytes: Number(r.free_space_bytes || 0),
        usedSpaceBytes: Number(r.used_space_bytes || 0),
        usagePercent,
        isSobr: Boolean(r.is_sobr),
        status: Number(r.status || 0),
        healthStatus: r.health_status || calculateStorageHealth(usagePercent),
      };
    });
  } catch {
    return getMockRepositories();
  }
}
