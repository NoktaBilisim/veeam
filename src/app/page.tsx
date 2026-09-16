'use client';

import * as React from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { StatusPieChart } from '@/components/dashboard/StatusPieChart';
import { BackupTrendChart } from '@/components/dashboard/BackupTrendChart';
import { StorageOverviewCard } from '@/components/dashboard/StorageOverviewCard';
import { RecentAlertsList } from '@/components/dashboard/RecentAlertsList';
import { SessionDetailDrawer } from '@/components/jobs/SessionDetailDrawer';
import { CardSkeleton, ChartSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { OverviewResponse } from '@/types/veeam';
import {
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HardDrive,
  ShieldCheck,
  Server,
  Activity,
} from 'lucide-react';

export default function DashboardPage() {
  const [data, setData] = React.useState<OverviewResponse | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshInterval, setRefreshInterval] = React.useState<number>(30);
  const [isRefreshing, setIsRefreshing] = React.useState<boolean>(false);
  const [range, setRange] = React.useState<'24h' | '7d' | '30d'>('24h');
  const [selectedSessionId, setSelectedSessionId] = React.useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState<boolean>(false);

  const fetchOverview = React.useCallback(
    async (isManual = false) => {
      if (isManual) setIsRefreshing(true);
      try {
        const res = await fetch(`/api/v1/overview?range=${range}`);
        if (!res.ok) {
          throw new Error(`Dashboard metrikleri alınamadı (HTTP ${res.status})`);
        }
        const json = await res.json();
        if (json.success && json.data) {
          setData(json.data);
          setError(null);
        } else {
          throw new Error(json.error?.message || 'Geçersiz veri biçimi');
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu');
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [range]
  );

  React.useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleOpenSession = (sessionId: string) => {
    setSelectedSessionId(sessionId);
    setDrawerOpen(true);
  };

  const handleCloseSession = () => {
    setDrawerOpen(false);
    setSelectedSessionId(null);
  };

  return (
    <AppLayout
      headerProps={{
        title: 'Veeam 12 Backup Dashboard',
        subtitle: 'Canlı yedekleme durumu, SLA uyumluluğu ve depolama metrikleri',
        onRefresh: () => fetchOverview(true),
        isRefreshing,
        refreshInterval,
        onIntervalChange: setRefreshInterval,
      }}
    >
      {/* 1. Loading State */}
      {loading && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <CardSkeleton count={4} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <ChartSkeleton className="lg:col-span-1" height={260} />
            <ChartSkeleton className="lg:col-span-2" height={260} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CardSkeleton count={2} />
          </div>
        </div>
      )}

      {/* 2. Error State */}
      {!loading && error && (
        <ErrorState
          title="Metrikler Yüklenemedi"
          message={error}
          onRetry={() => fetchOverview(true)}
          isRetrying={isRefreshing}
        />
      )}

      {/* 3. Empty State */}
      {!loading && !error && (!data || data.summary.totalJobs === 0) && (
        <EmptyState
          title="Yedekleme İşi Bulunamadı"
          description="Veeam veritabanında henüz tanımlı bir yedekleme görevi bulunmuyor veya erişim izni yok."
          actionLabel="Tekrar Kontrol Et"
          onAction={() => fetchOverview(true)}
        />
      )}

      {/* 4. Success State */}
      {!loading && !error && data && (
        <div className="space-y-6">
          {/* Top 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              title="Toplam Görev"
              value={data.summary.totalJobs}
              subtitle={`${data.summary.activeJobs} Aktif / Çalışan`}
              icon={Layers}
              statusColor="blue"
              badge="v12"
            />
            <KpiCard
              title="Başarılı Oturum"
              value={data.summary.successfulSessions}
              subtitle={`Toplam ${data.summary.totalSessions} oturum arasından`}
              icon={CheckCircle2}
              statusColor="emerald"
              trend={{
                value: `%${data.summary.successRatePercent.toFixed(1)}`,
                isPositive: data.summary.successRatePercent >= (data.summary.slaTargetPercent || 99.0),
                label: 'SLA',
              }}
            />
            <KpiCard
              title="Uyarı / Hata"
              value={`${data.summary.warningSessions} / ${data.summary.failedSessions}`}
              subtitle={`${data.summary.failedSessions} Kritik Başarısızlık`}
              icon={data.summary.failedSessions > 0 ? XCircle : AlertTriangle}
              statusColor={data.summary.failedSessions > 0 ? 'rose' : 'amber'}
            />
            <KpiCard
              title="Korunan Sunucular"
              value={data.summary.protectedWorkloadsCount}
              subtitle={
                data.summary.unprotectedWorkloadsCount > 0
                  ? `${data.summary.unprotectedWorkloadsCount} Korumasız Sunucu!`
                  : 'Tüm iş yükleri güvende'
              }
              icon={Server}
              statusColor={data.summary.unprotectedWorkloadsCount > 0 ? 'rose' : 'indigo'}
            />
          </div>

          {/* Charts Row: Donut Pie & Hourly Bar/Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <StatusPieChart
              className="lg:col-span-1"
              successful={data.summary.successfulSessions}
              warning={data.summary.warningSessions}
              failed={data.summary.failedSessions}
              successRate={data.summary.successRatePercent}
              slaTarget={data.summary.slaTargetPercent || 99.0}
            />

            <BackupTrendChart
              className="lg:col-span-2"
              data={data.hourlyTrend}
              range={range}
              onRangeChange={setRange}
            />
          </div>

          {/* Bottom Row: Storage Overview & Recent Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <StorageOverviewCard
              totalBytes={data.summary.totalBackupStorageBytes}
              usedBytes={data.summary.usedBackupStorageBytes}
              freeBytes={data.summary.freeBackupStorageBytes}
              usagePercent={data.summary.storageUsagePercent}
            />

            <RecentAlertsList
              alerts={data.recentAlerts}
              onSelectSession={handleOpenSession}
            />
          </div>
        </div>
      )}

      {/* Shared Session Detail Drawer */}
      <SessionDetailDrawer
        sessionId={selectedSessionId}
        isOpen={drawerOpen}
        onClose={handleCloseSession}
      />
    </AppLayout>
  );
}
