import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { BackupRepository } from '@/types/veeam';
import { formatBytes, cn } from '@/lib/utils';
import {
  Database,
  FolderTree,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HardDrive,
  Layers,
} from 'lucide-react';

export interface RepositoryGridProps {
  repositories: BackupRepository[];
}

export function RepositoryGrid({ repositories }: RepositoryGridProps) {
  const getHealthBadge = (health: string, usagePercent: number) => {
    if (usagePercent >= 95 || health === 'CRITICAL') {
      return (
        <Badge variant="danger" dot>
          Kritik Doluluk
        </Badge>
      );
    }
    if (usagePercent >= 85 || health === 'WARNING') {
      return (
        <Badge variant="warning" dot>
          Yüksek Doluluk
        </Badge>
      );
    }
    if (health === 'OFFLINE') {
      return (
        <Badge variant="danger" dot>
          Çevrimdışı
        </Badge>
      );
    }
    return (
      <Badge variant="success" dot>
        Normal
      </Badge>
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {repositories.map((repo) => {
        const isCritical = repo.usagePercent >= 95;
        const isWarning = repo.usagePercent >= 85 && repo.usagePercent < 95;

        return (
          <Card
            key={repo.id}
            className={cn(
              'flex flex-col justify-between transition-all duration-200 shadow-sm hover:shadow-md border',
              isCritical
                ? 'border-rose-500/40 bg-rose-500/[0.02]'
                : isWarning
                ? 'border-amber-500/40 bg-amber-500/[0.02]'
                : 'border-border'
            )}
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-lg border shrink-0',
                      isCritical
                        ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        : isWarning
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        : 'border-border bg-muted/40 text-primary'
                    )}
                  >
                    <Database className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="truncate text-sm sm:text-base">
                      {repo.name}
                    </CardTitle>
                    <div className="flex items-center space-x-1.5 mt-0.5">
                      {repo.isSobr && (
                        <span className="rounded bg-primary/10 text-primary text-[10px] font-bold px-1.5 py-0.2">
                          SOBR
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground truncate font-mono">
                        {repo.path}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {getHealthBadge(repo.healthStatus, repo.usagePercent)}
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-1 pb-5">
              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Kapasite Kullanımı</span>
                  <span
                    className={cn(
                      'font-bold',
                      isCritical
                        ? 'text-rose-600 dark:text-rose-400'
                        : isWarning
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    )}
                  >
                    %{repo.usagePercent.toFixed(1)}
                  </span>
                </div>
                <ProgressBar
                  value={repo.usagePercent}
                  size="md"
                  pulseOnCritical={true}
                />
              </div>

              {/* Stats Box */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
                <div className="rounded-md bg-muted/40 p-2">
                  <div className="text-[10px] font-medium text-muted-foreground uppercase">Kullanılan</div>
                  <div className="text-xs font-bold text-foreground mt-0.5 truncate">
                    {formatBytes(repo.usedSpaceBytes)}
                  </div>
                </div>

                <div className="rounded-md bg-muted/40 p-2">
                  <div className="text-[10px] font-medium text-muted-foreground uppercase">Kalan Boş</div>
                  <div
                    className={cn(
                      'text-xs font-bold mt-0.5 truncate',
                      isCritical
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    )}
                  >
                    {formatBytes(repo.freeSpaceBytes)}
                  </div>
                </div>

                <div className="rounded-md bg-muted/40 p-2">
                  <div className="text-[10px] font-medium text-muted-foreground uppercase">Toplam</div>
                  <div className="text-xs font-bold text-foreground mt-0.5 truncate">
                    {formatBytes(repo.capacityBytes)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
