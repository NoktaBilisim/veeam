import * as React from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatBytes, cn } from '@/lib/utils';
import { Database, HardDrive, ArrowRight } from 'lucide-react';

export interface StorageOverviewCardProps {
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  usagePercent: number;
  className?: string;
}

export function StorageOverviewCard({
  totalBytes,
  usedBytes,
  freeBytes,
  usagePercent,
  className,
}: StorageOverviewCardProps) {
  return (
    <Card className={cn('flex flex-col shadow-sm justify-between', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Database className="h-4 w-4 text-primary" />
            <CardTitle>Depolama Alanları</CardTitle>
          </div>
          <Link
            href="/repositories"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            Tüm Depolar
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <CardDescription>Yedekleme havuzları toplam kapasite durumu</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pb-5">
        {/* Progress Bar with automatic color alerting */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">Toplam Doluluk Oranı</span>
            <span
              className={cn(
                'font-bold',
                usagePercent >= 95
                  ? 'text-rose-600 dark:text-rose-400'
                  : usagePercent >= 85
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              )}
            >
              %{usagePercent.toFixed(1)}
            </span>
          </div>
          <ProgressBar value={usagePercent} size="lg" pulseOnCritical={true} />
        </div>

        {/* Capacity Breakdown Stats */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
          <div className="rounded-md bg-muted/40 p-2.5">
            <div className="text-[11px] font-medium text-muted-foreground">Kullanılan</div>
            <div className="text-sm font-bold text-foreground mt-0.5 truncate">
              {formatBytes(usedBytes)}
            </div>
          </div>

          <div className="rounded-md bg-muted/40 p-2.5">
            <div className="text-[11px] font-medium text-muted-foreground">Boş Alan</div>
            <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 truncate">
              {formatBytes(freeBytes)}
            </div>
          </div>

          <div className="rounded-md bg-muted/40 p-2.5">
            <div className="text-[11px] font-medium text-muted-foreground">Toplam Kapasite</div>
            <div className="text-sm font-bold text-foreground mt-0.5 truncate">
              {formatBytes(totalBytes)}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
