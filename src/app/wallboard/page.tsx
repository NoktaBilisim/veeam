'use client';

import * as React from 'react';
import Link from 'next/link';
import { OverviewResponse, BackupRepository } from '@/types/veeam';
import { formatBytes, formatDuration, formatRelativeTime, cn } from '@/lib/utils';
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Database,
  Maximize,
  Minimize,
  RefreshCw,
  Layers,
  Server,
  ArrowLeft,
  Activity,
  HardDrive,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

export default function WallboardPage() {
  const [data, setData] = React.useState<OverviewResponse | null>(null);
  const [repos, setRepos] = React.useState<BackupRepository[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [currentTime, setCurrentTime] = React.useState<string>('');
  const [currentDate, setCurrentDate] = React.useState<string>('');
  const [isFullscreen, setIsFullscreen] = React.useState<boolean>(false);
  const [countdown, setCountdown] = React.useState<number>(30);
  const [isRefreshing, setIsRefreshing] = React.useState<boolean>(false);
  const [mounted, setMounted] = React.useState<boolean>(false);

  // Live Digital Clock
  React.useEffect(() => {
    setMounted(true);
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('tr-TR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      setCurrentDate(
        now.toLocaleDateString('tr-TR', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = React.useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);
    try {
      const [overviewRes, repoRes] = await Promise.all([
        fetch('/api/v1/overview?range=24h'),
        fetch('/api/v1/repositories'),
      ]);

      if (!overviewRes.ok || !repoRes.ok) {
        throw new Error('Wallboard verileri yüklenemedi');
      }

      const overviewJson = await overviewRes.json();
      const repoJson = await repoRes.json();

      if (overviewJson.success && overviewJson.data) {
        setData(overviewJson.data);
      }
      if (repoJson.success && repoJson.data) {
        setRepos(repoJson.data);
      }
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Veri akışında kesinti oluştu');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Initial fetch and 30s auto-refresh
  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Countdown timer
  React.useEffect(() => {
    setCountdown(30);
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchData();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [fetchData]);

  // Fullscreen toggle handler
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
      }
    }
  };

  React.useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const isSlaMet = (data?.summary.successRatePercent ?? 100) >= (data?.summary.slaTargetPercent ?? 99.0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col p-4 sm:p-6 select-none font-sans overflow-x-hidden antialiased">
      {/* Wallboard Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center space-x-4">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-primary border border-primary/40 hover:bg-primary/30 transition-colors"
            title="Dashboard'a Geri Dön"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex items-center space-x-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold shadow-lg shadow-primary/20">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase">
                  VEEAM NOC WALLBOARD
                </h1>
                <span className="flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                  CANLI
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Veeam 12 PostgreSQL Canlı Operasyon Takip Ekranı
              </p>
            </div>
          </div>
        </div>

        {/* Live Clock & Fullscreen Controls */}
        <div className="flex items-center space-x-4">
          {/* Refresh Countdown */}
          <div className="flex items-center space-x-2 rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-1.5 text-xs text-slate-400 font-mono">
            <RefreshCw className={cn('h-3.5 w-3.5 text-primary', isRefreshing && 'animate-spin')} />
            <span>Yenileme: <strong className="text-white font-bold">{countdown}s</strong></span>
          </div>

          {/* Large Digital Clock */}
          {mounted && (
            <div className="flex flex-col items-end">
              <div className="text-2xl sm:text-3xl font-mono font-black tracking-wider text-primary">
                {currentTime}
              </div>
              <div className="text-[11px] text-slate-400 font-medium capitalize">
                {currentDate}
              </div>
            </div>
          )}

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekrana Geç'}
            aria-label="Tam Ekran"
          >
            {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Main Grid Content */}
      <main className="flex-1 pt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Top Hero SLA & Big Metrics (Left 4 cols) */}
        <div className="lg:col-span-4 flex flex-col space-y-4">
          {/* Giant Success Rate SLA Banner */}
          <div
            className={cn(
              'rounded-2xl border p-6 flex flex-col items-center justify-center text-center shadow-2xl relative overflow-hidden',
              isSlaMet
                ? 'border-emerald-500/40 bg-gradient-to-b from-emerald-950/40 to-slate-900/80'
                : 'border-rose-500/50 bg-gradient-to-b from-rose-950/50 to-slate-900/80'
            )}
          >
            <div className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-1">
              24 Saatlik SLA Başarı Oranı
            </div>

            <div
              className={cn(
                'text-6xl sm:text-7xl font-black tracking-tight font-mono my-2',
                isSlaMet ? 'text-emerald-400' : 'text-rose-400'
              )}
            >
              %{data?.summary.successRatePercent.toFixed(1) ?? '100.0'}
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="text-slate-400">SLA Hedefi: %{data?.summary.slaTargetPercent?.toFixed(1) ?? '99.0'}</span>
              <span
                className={cn(
                  'rounded px-2 py-0.5 text-[11px] font-bold',
                  isSlaMet ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                )}
              >
                {isSlaMet ? 'SLA HEDEFİ SAĞLANDI' : 'SLA HEDEFİ İHLAL EDİLDİ'}
              </span>
            </div>

            {/* Quick Session Result Counter Bar */}
            <div className="grid grid-cols-3 gap-2 w-full mt-6 pt-4 border-t border-slate-800/80 text-center">
              <div className="rounded-xl bg-emerald-500/10 p-2 border border-emerald-500/20">
                <div className="text-[11px] font-bold text-emerald-400">BAŞARILI</div>
                <div className="text-xl font-black text-white mt-0.5">
                  {data?.summary.successfulSessions ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-amber-500/10 p-2 border border-amber-500/20">
                <div className="text-[11px] font-bold text-amber-400">UYARI</div>
                <div className="text-xl font-black text-white mt-0.5">
                  {data?.summary.warningSessions ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-rose-500/10 p-2 border border-rose-500/20">
                <div className="text-[11px] font-bold text-rose-400">HATA</div>
                <div className="text-xl font-black text-white mt-0.5">
                  {data?.summary.failedSessions ?? 0}
                </div>
              </div>
            </div>
          </div>

          {/* 4 Mini KPI Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
                <span>Toplam Görev</span>
                <Layers className="h-4 w-4 text-primary" />
              </div>
              <div className="text-2xl font-black text-white mt-2">
                {data?.summary.totalJobs ?? 0}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {data?.summary.activeJobs ?? 0} Aktif Çalışan
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
                <span>Korunan VM</span>
                <Server className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black text-white mt-2">
                {data?.summary.protectedWorkloadsCount ?? 0}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {data?.summary.unprotectedWorkloadsCount ?? 0} Korumasız
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
                <span>Transfer Veri</span>
                <HardDrive className="h-4 w-4 text-sky-400" />
              </div>
              <div className="text-lg font-black text-white mt-2 truncate">
                {formatBytes(data?.summary.totalTransferredBytes ?? 0)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Son 24 saat</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
                <span>Depo Doluluk</span>
                <Database className="h-4 w-4 text-amber-400" />
              </div>
              <div className="text-2xl font-black text-white mt-2">
                %{data?.summary.storageUsagePercent?.toFixed(1) ?? '0'}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">
                {formatBytes(data?.summary.freeBackupStorageBytes ?? 0)} Boş
              </div>
            </div>
          </div>
        </div>

        {/* Center & Right Area (8 cols) */}
        <div className="lg:col-span-8 flex flex-col space-y-4">
          {/* 24-Hour Hourly Trend Bar Chart */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <Activity className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                  24 Saatlik Oturum Aktivite Trendi
                </h3>
              </div>
              <div className="flex items-center space-x-4 text-xs font-medium">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Başarılı
                </span>
                <span className="flex items-center gap-1.5 text-amber-400">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Uyarı
                </span>
                <span className="flex items-center gap-1.5 text-rose-400">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Hata
                </span>
              </div>
            </div>

            <div className="h-48 w-full">
              {mounted && data?.hourlyTrend ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.hourlyTrend}
                    margin={{ top: 5, right: 5, left: -25, bottom: 0 }}
                    barSize={12}
                  >
                    <XAxis
                      dataKey="hour"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                          const s = payload[0]?.value || 0;
                          const w = payload[1]?.value || 0;
                          const f = payload[2]?.value || 0;
                          return (
                            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2 text-xs shadow-xl space-y-1">
                              <p className="font-bold text-white">Saat: {label}</p>
                              <p className="text-emerald-400">Başarılı: {s}</p>
                              <p className="text-amber-400">Uyarı: {w}</p>
                              <p className="text-rose-400">Hata: {f}</p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="success" stackId="a" fill="#10B981" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="warning" stackId="a" fill="#F59E0B" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="failed" stackId="a" fill="#EF4444" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full bg-slate-800/30 rounded animate-pulse" />
              )}
            </div>
          </div>

          {/* Bottom Split: Recent Critical Alerts & Storage Bars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
            {/* Recent Alerts Feed */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2 text-rose-400">
                    <ShieldAlert className="h-4 w-4" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                      Aktif Alarmlar & Hatalar
                    </h3>
                  </div>
                  <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                    {data?.recentAlerts?.length ?? 0} Bildirim
                  </span>
                </div>

                <div className="space-y-2">
                  {!data?.recentAlerts || data.recentAlerts.length === 0 ? (
                    <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-950/20 text-center">
                      <CheckCircle2 className="h-6 w-6 text-emerald-400 mx-auto mb-1" />
                      <div className="text-xs font-semibold text-white">Alarm Yok</div>
                      <div className="text-[10px] text-slate-400">Tüm yedekleme operasyonları sorunsuz</div>
                    </div>
                  ) : (
                    data.recentAlerts.slice(0, 3).map((alert, idx) => (
                      <div
                        key={alert.id || idx}
                        className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-950/30 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white truncate max-w-[200px]">
                            {alert.jobName}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatRelativeTime(alert.timestamp || alert.startTime)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 line-clamp-1 font-mono">
                          {alert.message}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Repositories Capacity Bars */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2 text-primary">
                    <Database className="h-4 w-4" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                      Depolama Alanları Doluluk
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400 font-medium">
                    {repos.length} Depo
                  </span>
                </div>

                <div className="space-y-3">
                  {repos.slice(0, 3).map((r) => {
                    const isCritical = r.usagePercent >= 95;
                    const isWarning = r.usagePercent >= 85 && r.usagePercent < 95;

                    return (
                      <div key={r.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-white truncate max-w-[180px]">
                            {r.name}
                          </span>
                          <span
                            className={cn(
                              'font-bold font-mono',
                              isCritical ? 'text-rose-400' : isWarning ? 'text-amber-400' : 'text-emerald-400'
                            )}
                          >
                            %{r.usagePercent.toFixed(1)}
                          </span>
                        </div>

                        {/* Custom Bar */}
                        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-500',
                              isCritical ? 'bg-rose-500 animate-pulse' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                            )}
                            style={{ width: `${Math.min(100, r.usagePercent)}%` }}
                          />
                        </div>

                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>Kullanılan: {formatBytes(r.usedSpaceBytes)}</span>
                          <span>Boş: {formatBytes(r.freeSpaceBytes)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
