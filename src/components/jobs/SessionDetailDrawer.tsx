'use client';

import * as React from 'react';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { VeeamJobSessionDetail } from '@/types/veeam';
import { formatBytes, formatDuration, formatRelativeTime, cn } from '@/lib/utils';
import {
  Clock,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Check,
  Terminal,
  Server,
  Layers,
} from 'lucide-react';

export interface SessionDetailDrawerProps {
  sessionId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function SessionDetailDrawer({
  sessionId,
  isOpen,
  onClose,
}: SessionDetailDrawerProps) {
  const [session, setSession] = React.useState<VeeamJobSessionDetail | null>(null);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<boolean>(false);

  const fetchSession = React.useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/sessions/${id}`);
      if (!res.ok) {
        throw new Error(`Oturum yüklenemedi (HTTP ${res.status})`);
      }
      const json = await res.json();
      if (json.success && json.data) {
        setSession(json.data);
      } else {
        throw new Error(json.error?.message || 'Geçersiz veri formatı');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (isOpen && sessionId) {
      fetchSession(sessionId);
    } else {
      setSession(null);
      setError(null);
    }
  }, [isOpen, sessionId, fetchSession]);

  const handleCopyLog = () => {
    if (!session) return;
    const logText = session.logDetails || session.log || 'Log detayı bulunmuyor.';
    navigator.clipboard.writeText(logText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getResultBadge = (result: number | string) => {
    const isSuccess = result === 0 || result === 'Success';
    const isWarning = result === 1 || result === 'Warning';
    const isFailed = result === 2 || result === 'Failed';

    if (isSuccess) return <Badge variant="success" dot>Başarılı</Badge>;
    if (isWarning) return <Badge variant="warning" dot>Uyarı</Badge>;
    if (isFailed) return <Badge variant="danger" dot>Hata</Badge>;
    return <Badge variant="info" dot>Çalışıyor</Badge>;
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={session?.jobName || 'Oturum Detayları'}
      description={session ? `ID: ${session.id}` : 'Yükleniyor...'}
      width="xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <div className="text-xs text-muted-foreground">
            {session?.startTime && (
              <span>Başlangıç: {new Date(session.startTime).toLocaleString('tr-TR')}</span>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Kapat
          </Button>
        </div>
      }
    >
      {loading && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-40 w-full rounded-lg" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
      )}

      {error && (
        <ErrorState
          title="Oturum Detayı Alınamadı"
          message={error}
          onRetry={() => sessionId && fetchSession(sessionId)}
        />
      )}

      {!loading && !error && session && (
        <div className="space-y-6">
          {/* Top Meta Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground">Durum</div>
              <div>{getResultBadge(session.result)}</div>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>Çalışma Süresi</span>
              </div>
              <div className="text-sm font-bold text-foreground">
                {formatDuration(session.durationSeconds)}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <HardDrive className="h-3 w-3" />
                <span>Transfer Edilen</span>
              </div>
              <div className="text-sm font-bold text-foreground">
                {formatBytes(session.dataSizeBytes)}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <Layers className="h-3 w-3" />
                <span>Toplam Veri</span>
              </div>
              <div className="text-sm font-bold text-foreground">
                {formatBytes(session.totalSizeBytes)}
              </div>
            </div>
          </div>

          {/* Object Counts Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3.5 text-xs">
            <span className="font-semibold text-foreground">İşlenen Nesneler:</span>
            <div className="flex items-center gap-3">
              <span className="text-muted-foreground">
                Toplam: <strong className="text-foreground">{session.totalObjects}</strong>
              </span>
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <strong>{session.successfulObjects}</strong> Başarılı
              </span>
              {session.warningObjects > 0 && (
                <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <strong>{session.warningObjects}</strong> Uyarı
                </span>
              )}
              {session.failedObjects > 0 && (
                <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
                  <XCircle className="h-3.5 w-3.5" />
                  <strong>{session.failedObjects}</strong> Hata
                </span>
              )}
            </div>
          </div>

          {/* Task Sessions (Sub-tasks / Protected VMs inside this session) */}
          {session.taskSessions && session.taskSessions.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5" />
                Görev ve Sanal Makine Dağılımı ({session.taskSessions.length})
              </h4>
              <div className="rounded-lg border border-border overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-muted/50 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-2.5">Nesne / VM Adı</th>
                      <th className="p-2.5">Durum</th>
                      <th className="p-2.5">Süre</th>
                      <th className="p-2.5">Boyut</th>
                      <th className="p-2.5">Açıklama / Mesaj</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {session.taskSessions.map((task, idx) => (
                      <tr key={task.id || idx} className="hover:bg-muted/30 transition-colors">
                        <td className="p-2.5 font-medium text-foreground">{task.objectName}</td>
                        <td className="p-2.5">{getResultBadge(task.status)}</td>
                        <td className="p-2.5 text-muted-foreground">
                          {formatDuration(task.durationSeconds)}
                        </td>
                        <td className="p-2.5 text-muted-foreground">
                          {formatBytes(task.transferSizeBytes)}
                        </td>
                        <td className="p-2.5 text-muted-foreground max-w-xs truncate font-mono text-[11px]">
                          {task.details || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sanitized Log Box */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 text-primary" />
                Oturum Logları (Maskelenmiş)
              </h4>
              <Button
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 px-2 text-xs"
                onClick={handleCopyLog}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="text-emerald-500 font-semibold">Kopyalandı</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Logu Kopyala</span>
                  </>
                )}
              </Button>
            </div>

            <div className="relative rounded-lg border border-border bg-slate-950 p-4 text-xs font-mono text-slate-100 dark:bg-black/90 shadow-inner overflow-x-auto max-h-64 select-text">
              <pre className="whitespace-pre-wrap break-all leading-relaxed">
                {session.logDetails || session.log || 'Detaylı log kaydı bulunmuyor.'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}
