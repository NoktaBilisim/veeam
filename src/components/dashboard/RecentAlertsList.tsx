import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { RecentAlertItem } from '@/types/veeam';
import { formatRelativeTime, cn } from '@/lib/utils';
import { AlertTriangle, XCircle, CheckCircle2, ChevronRight, Bell } from 'lucide-react';

export interface RecentAlertsListProps {
  alerts: RecentAlertItem[];
  onSelectSession?: (sessionId: string) => void;
  className?: string;
}

export function RecentAlertsList({
  alerts,
  onSelectSession,
  className,
}: RecentAlertsListProps) {
  return (
    <Card className={cn('flex flex-col shadow-sm', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="h-4 w-4 text-rose-500" />
            <CardTitle>Son Alarmlar ve Uyarılar</CardTitle>
          </div>
          <span className="rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-bold text-rose-600 dark:text-rose-400">
            {alerts.length} Aktif Uyarı
          </span>
        </div>
        <CardDescription>Müdahale gerektiren son başarısız veya uyarılı işler</CardDescription>
      </CardHeader>

      <CardContent className="flex-1 pb-4">
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center rounded-lg border border-dashed border-emerald-500/30 bg-emerald-500/5">
            <CheckCircle2 className="h-10 w-10 text-emerald-500 mb-2" />
            <h4 className="text-sm font-semibold text-foreground">Her Şey Yolunda!</h4>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs">
              Son çalışma pencerelerinde herhangi bir kritik hata veya uyarı tespit edilmedi.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.slice(0, 5).map((alert) => {
              const isCritical = alert.severity === 'ERROR' || alert.result === 2;
              const sessionId = alert.sessionId || alert.id;

              return (
                <div
                  key={sessionId}
                  className={cn(
                    'flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border transition-colors',
                    isCritical
                      ? 'border-rose-500/25 bg-rose-500/5 hover:bg-rose-500/10'
                      : 'border-amber-500/25 bg-amber-500/5 hover:bg-amber-500/10'
                  )}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center space-x-2">
                      {isCritical ? (
                        <XCircle className="h-4 w-4 text-rose-500 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                      )}
                      <span className="font-semibold text-sm text-foreground truncate">
                        {alert.jobName}
                      </span>
                      <Badge variant={isCritical ? 'danger' : 'warning'} className="text-[10px] px-1.5 py-0">
                        {isCritical ? 'Kritik Hata' : 'Uyarı'}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground ml-auto hidden md:inline">
                        {formatRelativeTime(alert.timestamp || alert.startTime)}
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-1 font-mono pl-6">
                      {alert.message || 'Log detayı bulunmuyor.'}
                    </p>
                  </div>

                  {onSelectSession && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onSelectSession(sessionId)}
                      className="h-8 text-xs shrink-0 self-end sm:self-center gap-1 hover:bg-background/80"
                    >
                      <span>İncele</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
