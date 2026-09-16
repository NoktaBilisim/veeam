import {
  VeeamJob,
  VeeamJobSessionDetail,
  ProtectedWorkload,
  BackupRepository,
  OverviewResponse,
  PaginatedResponse,
  SessionResult,
  JobSessionState,
} from '@/types/veeam';
import { calculateRpoStatus, calculateStorageHealth } from '../utils';

export const MOCK_REPOSITORIES: BackupRepository[] = [
  {
    id: '99999999-9999-9999-9999-999999999991',
    name: 'Default Backup Repository (Local NVMe)',
    path: 'E:\\VeeamBackup',
    capacityBytes: 21990232555520, // 20 TB
    freeSpaceBytes: 7696581394432,  // 7 TB
    usedSpaceBytes: 14293651161088, // 13 TB
    usagePercent: 65.0,
    isSobr: false,
    status: 0,
    healthStatus: 'HEALTHY',
  },
  {
    id: '99999999-9999-9999-9999-999999999992',
    name: 'NAS-Immutable-Hardened-Repo',
    path: 'nfs://storage.lan/veeam_immutable',
    capacityBytes: 87960930222080, // 80 TB
    freeSpaceBytes: 10555311626649, // 9.6 TB
    usedSpaceBytes: 77405618595431, // 70.4 TB
    usagePercent: 88.0,
    isSobr: false,
    status: 0,
    healthStatus: 'WARNING',
  },
  {
    id: '99999999-9999-9999-9999-999999999993',
    name: 'Cloud-Scale-Out-Tier (Wasabi S3)',
    path: 's3://eu-central-veeam-vault',
    capacityBytes: 109951162777600, // 100 TB
    freeSpaceBytes: 15393162788864,  // 14 TB
    usedSpaceBytes: 94557999988736,  // 86 TB
    usagePercent: 86.0,
    isSobr: true,
    status: 0,
    healthStatus: 'WARNING',
  },
  {
    id: '99999999-9999-9999-9999-999999999994',
    name: 'Critical-Archive-Target (Direct SAS)',
    path: 'D:\\VeeamArchive',
    capacityBytes: 43980465111040, // 40 TB
    freeSpaceBytes: 1759218604441,  // 1.6 TB
    usedSpaceBytes: 42221246506599, // 38.4 TB
    usagePercent: 96.0,
    isSobr: false,
    status: 0,
    healthStatus: 'CRITICAL',
  },
];

const now = new Date();
const iso = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 3600 * 1000).toISOString();

export const MOCK_JOBS: VeeamJob[] = [
  {
    id: '11111111-1111-1111-1111-111111111101',
    name: 'Daily Prod Core VMs',
    description: 'Core production domain controllers & application servers',
    type: 0,
    typeName: 'VMware Backup',
    isActive: true,
    scheduleEnabled: true,
    status: 'Success',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111101',
    lastResult: SessionResult.SUCCESS,
    lastResultName: 'Success',
    lastState: JobSessionState.STOPPED,
    lastRunStart: iso(2),
    lastRunEnd: iso(1.5),
    durationSeconds: 1800,
    totalSizeBytes: 1073741824000,
    dataSizeBytes: 42949672960,
    processedSizeBytes: 1073741824000,
    progressPercent: 100,
    avgSpeedBps: 23860929,
    nextRun: iso(-22),
  },
  {
    id: '11111111-1111-1111-1111-111111111102',
    name: 'Daily PostgreSQL & MSSQL DBs',
    description: 'Database servers with application-aware guest processing',
    type: 0,
    typeName: 'VMware Backup',
    isActive: true,
    scheduleEnabled: true,
    status: 'Warning',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111102',
    lastResult: SessionResult.WARNING,
    lastResultName: 'Warning',
    lastState: JobSessionState.STOPPED,
    lastRunStart: iso(4),
    lastRunEnd: iso(3.1),
    durationSeconds: 3240,
    totalSizeBytes: 2147483648000,
    dataSizeBytes: 128849018880,
    processedSizeBytes: 2147483648000,
    progressPercent: 100,
    avgSpeedBps: 39768215,
    nextRun: iso(-20),
  },
  {
    id: '11111111-1111-1111-1111-111111111103',
    name: 'Physical File Server Agent Copy',
    description: 'NAS and physical file server daily backup',
    type: 24,
    typeName: 'Agent Backup',
    isActive: true,
    scheduleEnabled: true,
    status: 'Failed',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111103',
    lastResult: SessionResult.FAILED,
    lastResultName: 'Failed',
    lastState: JobSessionState.STOPPED,
    lastRunStart: iso(6),
    lastRunEnd: iso(5.7),
    durationSeconds: 1080,
    totalSizeBytes: 536870912000,
    dataSizeBytes: 0,
    processedSizeBytes: 53687091200,
    progressPercent: 100,
    avgSpeedBps: 0,
    nextRun: iso(-18),
  },
  {
    id: '11111111-1111-1111-1111-111111111104',
    name: 'Offsite S3 Immutable Copy Job',
    description: 'Secondary copy to immutable cloud repository',
    type: 2,
    typeName: 'Backup Copy',
    isActive: true,
    scheduleEnabled: true,
    status: 'Running',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111104',
    lastResult: SessionResult.IN_PROGRESS,
    lastResultName: 'Running',
    lastState: JobSessionState.WORKING,
    lastRunStart: iso(0.2),
    lastRunEnd: null,
    durationSeconds: 720,
    totalSizeBytes: 3221225472000,
    dataSizeBytes: 85899345920,
    processedSizeBytes: 2093796556800,
    progressPercent: 65,
    avgSpeedBps: 119304647,
    nextRun: null,
  },
  {
    id: '11111111-1111-1111-1111-111111111105',
    name: 'Hyper-V DMZ Edge Cluster Backup',
    description: 'DMZ Reverse proxies, WAFs, and mail gateways',
    type: 1,
    typeName: 'Hyper-V Backup',
    isActive: true,
    scheduleEnabled: true,
    status: 'Success',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111105',
    lastResult: SessionResult.SUCCESS,
    lastResultName: 'Success',
    lastState: JobSessionState.STOPPED,
    lastRunStart: iso(8),
    lastRunEnd: iso(7.4),
    durationSeconds: 2160,
    totalSizeBytes: 858993459200,
    dataSizeBytes: 32212254720,
    processedSizeBytes: 858993459200,
    progressPercent: 100,
    avgSpeedBps: 14913080,
    nextRun: iso(-16),
  },
  {
    id: '11111111-1111-1111-1111-111111111106',
    name: 'Kubernetes Persistent Volumes Snap',
    description: 'Rancher production cluster PV daily backup',
    type: 0,
    typeName: 'VMware Backup',
    isActive: true,
    scheduleEnabled: true,
    status: 'Success',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111106',
    lastResult: SessionResult.SUCCESS,
    lastResultName: 'Success',
    lastState: JobSessionState.STOPPED,
    lastRunStart: iso(10),
    lastRunEnd: iso(9.5),
    durationSeconds: 1800,
    totalSizeBytes: 1610612736000,
    dataSizeBytes: 64424509440,
    processedSizeBytes: 1610612736000,
    progressPercent: 100,
    avgSpeedBps: 35791394,
    nextRun: iso(-14),
  },
  {
    id: '11111111-1111-1111-1111-111111111107',
    name: 'Tape Vault Monthly Archive',
    description: 'LTO-8 tape archival for legal compliance',
    type: 5,
    typeName: 'Tape Backup',
    isActive: true,
    scheduleEnabled: false,
    status: 'Success',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111107',
    lastResult: SessionResult.SUCCESS,
    lastResultName: 'Success',
    lastState: JobSessionState.STOPPED,
    lastRunStart: iso(48),
    lastRunEnd: iso(41),
    durationSeconds: 25200,
    totalSizeBytes: 16106127360000,
    dataSizeBytes: 16106127360000,
    processedSizeBytes: 16106127360000,
    progressPercent: 100,
    avgSpeedBps: 639132038,
    nextRun: iso(-672),
  },
  {
    id: '11111111-1111-1111-1111-111111111108',
    name: 'Continuous Replication DR Site',
    description: 'Async block replication to secondary datacenter',
    type: 41,
    typeName: 'Replication',
    isActive: true,
    scheduleEnabled: true,
    status: 'Success',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111108',
    lastResult: SessionResult.SUCCESS,
    lastResultName: 'Success',
    lastState: JobSessionState.STOPPED,
    lastRunStart: iso(0.5),
    lastRunEnd: iso(0.4),
    durationSeconds: 360,
    totalSizeBytes: 429496729600,
    dataSizeBytes: 5368709120,
    processedSizeBytes: 429496729600,
    progressPercent: 100,
    avgSpeedBps: 14913080,
    nextRun: iso(-0.5),
  },
  {
    id: '11111111-1111-1111-1111-111111111109',
    name: 'Dev / Test Lab Infrastructure',
    description: 'Non-prod virtual machines daily snapshot',
    type: 0,
    typeName: 'VMware Backup',
    isActive: false,
    scheduleEnabled: false,
    status: 'Warning',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111109',
    lastResult: SessionResult.WARNING,
    lastResultName: 'Warning',
    lastState: JobSessionState.STOPPED,
    lastRunStart: iso(72),
    lastRunEnd: iso(71.2),
    durationSeconds: 2880,
    totalSizeBytes: 858993459200,
    dataSizeBytes: 21474836480,
    processedSizeBytes: 858993459200,
    progressPercent: 100,
    avgSpeedBps: 7456540,
    nextRun: null,
  },
  {
    id: '11111111-1111-1111-1111-111111111110',
    name: 'HR & Finance ERP File Repository',
    description: 'Encrypted network file share backup',
    type: 65,
    typeName: 'NAS / File Share',
    isActive: true,
    scheduleEnabled: true,
    status: 'Success',
    lastSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111110',
    lastResult: SessionResult.SUCCESS,
    lastResultName: 'Success',
    lastState: JobSessionState.STOPPED,
    lastRunStart: iso(14),
    lastRunEnd: iso(13.2),
    durationSeconds: 2880,
    totalSizeBytes: 1073741824000,
    dataSizeBytes: 10737418240,
    processedSizeBytes: 1073741824000,
    progressPercent: 100,
    avgSpeedBps: 3728270,
    nextRun: iso(-10),
  },
];

export const MOCK_SESSION_DETAILS: Record<string, VeeamJobSessionDetail> = {
  'aaaa1111-aaaa-1111-aaaa-111111111101': {
    id: 'aaaa1111-aaaa-1111-aaaa-111111111101',
    jobId: '11111111-1111-1111-1111-111111111101',
    jobName: 'Daily Prod Core VMs',
    jobType: 0,
    result: SessionResult.SUCCESS,
    resultName: 'Success',
    state: JobSessionState.STOPPED,
    startTime: iso(2),
    endTime: iso(1.5),
    durationSeconds: 1800,
    totalSizeBytes: 1073741824000,
    dataSizeBytes: 42949672960,
    progressPercent: 100,
    logDetails: 'Backup job completed successfully. 4 of 4 VMs processed with CBT acceleration.',
    log: 'Backup job completed successfully. 4 of 4 VMs processed with CBT acceleration.',
    totalObjects: 4,
    successfulObjects: 4,
    warningObjects: 0,
    failedObjects: 0,
    taskSessions: [
      {
        id: 'task-01',
        jobSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111101',
        objectName: 'srv-dc-01',
        status: SessionResult.SUCCESS,
        statusName: 'Success',
        startTime: iso(2),
        endTime: iso(1.8),
        durationSeconds: 720,
        transferSizeBytes: 10737418240,
        details: 'VM snapshot created, Changed Block Tracking enabled, 10 GB transferred.',
      },
      {
        id: 'task-02',
        jobSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111101',
        objectName: 'srv-dc-02',
        status: SessionResult.SUCCESS,
        statusName: 'Success',
        startTime: iso(1.8),
        endTime: iso(1.6),
        durationSeconds: 720,
        transferSizeBytes: 10737418240,
        details: 'VM snapshot created, 10 GB transferred.',
      },
      {
        id: 'task-03',
        jobSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111101',
        objectName: 'srv-app-01',
        status: SessionResult.SUCCESS,
        statusName: 'Success',
        startTime: iso(1.6),
        endTime: iso(1.5),
        durationSeconds: 360,
        transferSizeBytes: 21474836480,
        details: 'Incremental backup succeeded at 120 MB/s.',
      },
    ],
  },
  'aaaa1111-aaaa-1111-aaaa-111111111102': {
    id: 'aaaa1111-aaaa-1111-aaaa-111111111102',
    jobId: '11111111-1111-1111-1111-111111111102',
    jobName: 'Daily PostgreSQL & MSSQL DBs',
    jobType: 0,
    result: SessionResult.WARNING,
    resultName: 'Warning',
    state: JobSessionState.STOPPED,
    startTime: iso(4),
    endTime: iso(3.1),
    durationSeconds: 3240,
    totalSizeBytes: 2147483648000,
    dataSizeBytes: 128849018880,
    progressPercent: 100,
    logDetails: 'Warning: Guest processing warning: Unable to truncate SQL transaction log on db-replica-02. Truncate logs permission denied by server policy.',
    log: 'Warning: Guest processing warning: Unable to truncate SQL transaction log on db-replica-02. Truncate logs permission denied by server policy.',
    totalObjects: 3,
    successfulObjects: 2,
    warningObjects: 1,
    failedObjects: 0,
    taskSessions: [
      {
        id: 'task-11',
        jobSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111102',
        objectName: 'srv-db-master',
        status: SessionResult.SUCCESS,
        statusName: 'Success',
        startTime: iso(4),
        endTime: iso(3.5),
        durationSeconds: 1800,
        transferSizeBytes: 107374182400,
        details: 'VSS freeze successful, WAL archive points created.',
      },
      {
        id: 'task-12',
        jobSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111102',
        objectName: 'srv-db-replica-02',
        status: SessionResult.WARNING,
        statusName: 'Warning',
        startTime: iso(3.5),
        endTime: iso(3.1),
        durationSeconds: 1440,
        transferSizeBytes: 21474836480,
        details: 'VSS Warning: SQL Server transaction log truncation was skipped due to secondary availability group state.',
      },
    ],
  },
  'aaaa1111-aaaa-1111-aaaa-111111111103': {
    id: 'aaaa1111-aaaa-1111-aaaa-111111111103',
    jobId: '11111111-1111-1111-1111-111111111103',
    jobName: 'Physical File Server Agent Copy',
    jobType: 24,
    result: SessionResult.FAILED,
    resultName: 'Failed',
    state: JobSessionState.STOPPED,
    startTime: iso(6),
    endTime: iso(5.7),
    durationSeconds: 1080,
    totalSizeBytes: 536870912000,
    dataSizeBytes: 0,
    progressPercent: 100,
    logDetails: 'Error: Veeam Agent on srv-files-01 is unreachable on port 6184. Socket connection closed by remote host 192.168.10.45:6184.',
    log: 'Error: Veeam Agent on srv-files-01 is unreachable on port 6184. Socket connection closed by remote host 192.168.10.45:6184.',
    totalObjects: 1,
    successfulObjects: 0,
    warningObjects: 0,
    failedObjects: 1,
    taskSessions: [
      {
        id: 'task-21',
        jobSessionId: 'aaaa1111-aaaa-1111-aaaa-111111111103',
        objectName: 'srv-files-01',
        status: SessionResult.FAILED,
        statusName: 'Failed',
        startTime: iso(6),
        endTime: iso(5.7),
        durationSeconds: 1080,
        transferSizeBytes: 0,
        details: 'Error: Cannot establish connection to agent daemon. Network connection timed out after 3 retries.',
      },
    ],
  },
};

export const MOCK_WORKLOADS: ProtectedWorkload[] = [
  {
    id: '55555555-5555-5555-5555-555555555501',
    name: 'srv-dc-01',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-01.domain.lan',
    jobName: 'Daily Prod Core VMs',
    totalSizeBytes: 214748364800,
    lastBackupTime: iso(2),
    restorePointCount: 14,
    hasImmutableBackup: true,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 2.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555502',
    name: 'srv-dc-02',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-01.domain.lan',
    jobName: 'Daily Prod Core VMs',
    totalSizeBytes: 214748364800,
    lastBackupTime: iso(2),
    restorePointCount: 14,
    hasImmutableBackup: true,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 2.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555503',
    name: 'srv-app-01',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-01.domain.lan',
    jobName: 'Daily Prod Core VMs',
    totalSizeBytes: 536870912000,
    lastBackupTime: iso(2),
    restorePointCount: 14,
    hasImmutableBackup: true,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 2.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555504',
    name: 'srv-db-master',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-02.domain.lan',
    jobName: 'Daily PostgreSQL & MSSQL DBs',
    totalSizeBytes: 1073741824000,
    lastBackupTime: iso(4),
    restorePointCount: 30,
    hasImmutableBackup: true,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 4.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555505',
    name: 'srv-db-replica-02',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-02.domain.lan',
    jobName: 'Daily PostgreSQL & MSSQL DBs',
    totalSizeBytes: 1073741824000,
    lastBackupTime: iso(4),
    restorePointCount: 28,
    hasImmutableBackup: true,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 4.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555506',
    name: 'srv-dmz-proxy-01',
    type: 'VirtualMachine',
    hostName: 'hyperv-dmz-host01',
    jobName: 'Hyper-V DMZ Edge Cluster Backup',
    totalSizeBytes: 107374182400,
    lastBackupTime: iso(8),
    restorePointCount: 7,
    hasImmutableBackup: false,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 8.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555507',
    name: 'srv-k8s-node-01',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-03.domain.lan',
    jobName: 'Kubernetes Persistent Volumes Snap',
    totalSizeBytes: 536870912000,
    lastBackupTime: iso(10),
    restorePointCount: 12,
    hasImmutableBackup: true,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 10.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555508',
    name: 'srv-k8s-node-02',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-03.domain.lan',
    jobName: 'Kubernetes Persistent Volumes Snap',
    totalSizeBytes: 536870912000,
    lastBackupTime: iso(10),
    restorePointCount: 12,
    hasImmutableBackup: true,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 10.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555509',
    name: 'srv-nas-gateway',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-01.domain.lan',
    jobName: 'HR & Finance ERP File Repository',
    totalSizeBytes: 322122547200,
    lastBackupTime: iso(14),
    restorePointCount: 20,
    hasImmutableBackup: true,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 14.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555510',
    name: 'srv-stage-billing-01',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-02.domain.lan',
    jobName: 'Dev / Test Lab Infrastructure',
    totalSizeBytes: 429496729600,
    lastBackupTime: iso(30),
    restorePointCount: 4,
    hasImmutableBackup: false,
    rpoStatus: 'WARNING',
    hoursSinceLastBackup: 30.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555511',
    name: 'srv-dev-qa-worker',
    type: 'VirtualMachine',
    hostName: 'esxi-cluster-02.domain.lan',
    jobName: 'Dev / Test Lab Infrastructure',
    totalSizeBytes: 214748364800,
    lastBackupTime: iso(36),
    restorePointCount: 3,
    hasImmutableBackup: false,
    rpoStatus: 'WARNING',
    hoursSinceLastBackup: 36.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555512',
    name: 'srv-files-01',
    type: 'PhysicalMachine',
    hostName: 'datacenter-rack-b04',
    jobName: 'Physical File Server Agent Copy',
    totalSizeBytes: 10995116277760,
    lastBackupTime: iso(54),
    restorePointCount: 5,
    hasImmutableBackup: false,
    rpoStatus: 'CRITICAL',
    hoursSinceLastBackup: 54.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555513',
    name: 'srv-legacy-oracle9',
    type: 'VirtualMachine',
    hostName: 'esxi-legacy-standalone',
    jobName: 'Unassigned',
    totalSizeBytes: 858993459200,
    lastBackupTime: iso(96),
    restorePointCount: 1,
    hasImmutableBackup: false,
    rpoStatus: 'CRITICAL',
    hoursSinceLastBackup: 96.0,
  },
  {
    id: '55555555-5555-5555-5555-555555555514',
    name: 'srv-test-unprotected-01',
    type: 'VirtualMachine',
    hostName: 'esxi-dev-01',
    jobName: 'Unassigned',
    totalSizeBytes: 107374182400,
    lastBackupTime: null,
    restorePointCount: 0,
    hasImmutableBackup: false,
    rpoStatus: 'CRITICAL',
    hoursSinceLastBackup: null,
  },
  {
    id: '55555555-5555-5555-5555-555555555515',
    name: 'srv-cloud-jumpbox',
    type: 'CloudInstance',
    hostName: 'aws-eu-central-1',
    jobName: 'Offsite S3 Immutable Copy Job',
    totalSizeBytes: 53687091200,
    lastBackupTime: iso(1),
    restorePointCount: 60,
    hasImmutableBackup: true,
    rpoStatus: 'OK',
    hoursSinceLastBackup: 1.0,
  },
];

export function getMockOverviewData(range: '24h' | '7d' | '30d' = '24h'): OverviewResponse {
  const multiplier = range === '30d' ? 30 : range === '7d' ? 7 : 1;

  const totalJobs = MOCK_JOBS.length;
  const activeJobs = MOCK_JOBS.filter((j) => j.isActive).length;
  const successfulSessions = 42 * multiplier;
  const warningSessions = 2 * multiplier;
  const failedSessions = 1 * multiplier;
  const runningSessions = 1;
  const totalSessions = successfulSessions + warningSessions + failedSessions + runningSessions;

  const successRatePercent = Number(
    ((successfulSessions / (successfulSessions + warningSessions + failedSessions)) * 100).toFixed(1)
  );

  const totalCapacity = MOCK_REPOSITORIES.reduce((acc, r) => acc + r.capacityBytes, 0);
  const totalUsed = MOCK_REPOSITORIES.reduce((acc, r) => acc + r.usedSpaceBytes, 0);
  const totalFree = MOCK_REPOSITORIES.reduce((acc, r) => acc + r.freeSpaceBytes, 0);
  const storageUsagePercent = Number(((totalUsed / totalCapacity) * 100).toFixed(1));

  const protectedCount = MOCK_WORKLOADS.filter((w) => w.rpoStatus === 'OK').length;
  const unprotectedCount = MOCK_WORKLOADS.filter((w) => w.rpoStatus === 'CRITICAL').length;

  const hourlyTrend = Array.from({ length: 24 }).map((_, i) => {
    const d = new Date(now.getTime() - (23 - i) * 3600 * 1000);
    const hourLabel = `${String(d.getHours()).padStart(2, '0')}:00`;
    const isErrorHour = i === 17;
    const isWarnHour = i === 19;

    return {
      timestamp: d.toISOString(),
      label: hourLabel,
      hour: hourLabel,
      success: isErrorHour ? 1 : isWarnHour ? 2 : Math.floor(Math.random() * 3) + 2,
      warning: isWarnHour ? 1 : 0,
      failed: isErrorHour ? 1 : 0,
      transferredBytes: Math.floor(Math.random() * 50 + 10) * 1024 * 1024 * 1024,
    };
  });

  const recentAlerts = [
    {
      id: 'alert-01',
      sessionId: 'aaaa1111-aaaa-1111-aaaa-111111111103',
      jobId: '11111111-1111-1111-1111-111111111103',
      jobName: 'Physical File Server Agent Copy',
      jobType: 'Agent Backup',
      startTime: iso(6),
      endTime: iso(5.7),
      timestamp: iso(6),
      result: SessionResult.FAILED,
      severity: 'ERROR' as const,
      message: 'Error: Agent srv-files-01 is unreachable on port 6184. Socket connection closed.',
      durationSeconds: 1080,
      dataSizeBytes: 0,
    },
    {
      id: 'alert-02',
      sessionId: 'aaaa1111-aaaa-1111-aaaa-111111111102',
      jobId: '11111111-1111-1111-1111-111111111102',
      jobName: 'Daily PostgreSQL & MSSQL DBs',
      jobType: 'VMware Backup',
      startTime: iso(4),
      endTime: iso(3.1),
      timestamp: iso(4),
      result: SessionResult.WARNING,
      severity: 'WARNING' as const,
      message: 'Warning: Unable to truncate SQL transaction log on db-replica-02.',
      durationSeconds: 3240,
      dataSizeBytes: 128849018880,
    },
    {
      id: 'alert-03',
      sessionId: 'aaaa1111-aaaa-1111-aaaa-111111111109',
      jobId: '11111111-1111-1111-1111-111111111109',
      jobName: 'Dev / Test Lab Infrastructure',
      jobType: 'VMware Backup',
      startTime: iso(72),
      endTime: iso(71.2),
      timestamp: iso(72),
      result: SessionResult.WARNING,
      severity: 'WARNING' as const,
      message: 'Warning: VMware snapshot consolidation needed for 2 staging VMs.',
      durationSeconds: 2880,
      dataSizeBytes: 21474836480,
    },
  ];

  return {
    summary: {
      totalJobs,
      activeJobs,
      totalSessions,
      successfulSessions,
      warningSessions,
      failedSessions,
      runningSessions,
      totalTransferredBytes: 4294967296000 * multiplier,
      successRatePercent,
      slaTargetPercent: 99.0,
      totalWorkloads: MOCK_WORKLOADS.length,
      protectedWorkloadsCount: protectedCount,
      unprotectedWorkloadsCount: unprotectedCount,
      totalBackupStorageBytes: totalCapacity,
      usedBackupStorageBytes: totalUsed,
      freeBackupStorageBytes: totalFree,
      storageUsagePercent,
    },
    recentAlerts,
    hourlyTrend,
  };
}

export function getMockJobs(filters: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): PaginatedResponse<VeeamJob> {
  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(100, Math.max(1, filters.limit || 20));

  let list = [...MOCK_JOBS];

  if (filters.status && filters.status.toLowerCase() !== 'all') {
    const statusQuery = filters.status.toLowerCase();
    list = list.filter((j) => {
      const currentStatus = (j.status || j.lastResultName).toLowerCase();
      return currentStatus === statusQuery;
    });
  }

  if (filters.search) {
    const term = filters.search.toLowerCase();
    list = list.filter((j) => j.name.toLowerCase().includes(term) || (j.description && j.description.toLowerCase().includes(term)));
  }

  const total = list.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const offset = (page - 1) * limit;
  const data = list.slice(offset, offset + limit);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

export function getMockSessionById(id: string): VeeamJobSessionDetail | null {
  if (MOCK_SESSION_DETAILS[id]) {
    return MOCK_SESSION_DETAILS[id];
  }

  // Check if it's one of the jobs' last session id
  const job = MOCK_JOBS.find((j) => j.lastSessionId === id || j.id === id);
  if (!job) return null;

  return {
    id: job.lastSessionId || id,
    jobId: job.id,
    jobName: job.name,
    jobType: job.type,
    result: (job.lastResult as SessionResult) ?? SessionResult.SUCCESS,
    resultName: job.lastResultName,
    state: (job.lastState as JobSessionState) ?? JobSessionState.STOPPED,
    startTime: job.lastRunStart || iso(2),
    endTime: job.lastRunEnd,
    durationSeconds: job.durationSeconds,
    totalSizeBytes: job.totalSizeBytes,
    dataSizeBytes: job.dataSizeBytes,
    progressPercent: job.progressPercent,
    logDetails: `Generated fallback mock session detail for job: ${job.name}`,
    log: `Generated fallback mock session detail for job: ${job.name}`,
    totalObjects: 1,
    successfulObjects: job.lastResult === SessionResult.SUCCESS ? 1 : 0,
    warningObjects: job.lastResult === SessionResult.WARNING ? 1 : 0,
    failedObjects: job.lastResult === SessionResult.FAILED ? 1 : 0,
    taskSessions: [
      {
        id: `mock-task-${id}`,
        jobSessionId: id,
        objectName: `${job.name}-Workload-01`,
        status: (job.lastResult as SessionResult) ?? SessionResult.SUCCESS,
        statusName: job.lastResultName,
        startTime: job.lastRunStart || iso(2),
        endTime: job.lastRunEnd,
        durationSeconds: job.durationSeconds,
        transferSizeBytes: job.dataSizeBytes,
        details: 'Task completed as logged in mock session.',
      },
    ],
  };
}

export function getMockWorkloads(filters: {
  rpoViolationOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}): PaginatedResponse<ProtectedWorkload> {
  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(100, Math.max(1, filters.limit || 50));

  let list = MOCK_WORKLOADS.map((w) => {
    const { status, hoursSinceLastBackup } = calculateRpoStatus(w.lastBackupTime);
    return {
      ...w,
      rpoStatus: status,
      hoursSinceLastBackup: w.lastBackupTime ? hoursSinceLastBackup : null,
    };
  });

  if (filters.rpoViolationOnly) {
    list = list.filter((w) => w.rpoStatus === 'WARNING' || w.rpoStatus === 'CRITICAL');
  }

  if (filters.search) {
    const term = filters.search.toLowerCase();
    list = list.filter(
      (w) => w.name.toLowerCase().includes(term) || w.jobName.toLowerCase().includes(term) || (w.hostName && w.hostName.toLowerCase().includes(term))
    );
  }

  const total = list.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const offset = (page - 1) * limit;
  const data = list.slice(offset, offset + limit);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

export function getMockRepositories(): BackupRepository[] {
  return MOCK_REPOSITORIES.map((r) => {
    const healthStatus = calculateStorageHealth(r.usagePercent);
    return {
      ...r,
      healthStatus,
    };
  });
}
