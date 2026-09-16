import * as React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { RpoBadge } from './RpoBadge';
import { ProtectedWorkload } from '@/types/veeam';
import { formatBytes, formatRelativeTime, cn } from '@/lib/utils';
import { Server, HardDrive, History, Lock, Layers } from 'lucide-react';

export interface WorkloadTableProps {
  workloads: ProtectedWorkload[];
}

export function WorkloadTable({ workloads }: WorkloadTableProps) {
  const getPlatformBadge = (type: string) => {
    const t = (type || '').toLowerCase();
    if (t.includes('vmware') || t.includes('virtualmachine')) {
      return (
        <Badge variant="info" className="text-[10px] px-1.5 py-0 font-medium">
          VMware
        </Badge>
      );
    }
    if (t.includes('hyperv') || t.includes('hyper-v')) {
      return (
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-medium">
          Hyper-V
        </Badge>
      );
    }
    if (t.includes('physical') || t.includes('agent')) {
      return (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-medium">
          Physical Agent
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-medium">
        {type}
      </Badge>
    );
  };

  return (
    <div className="rounded-lg border border-border bg-card shadow-sm overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[260px]">Sanal Makine / Sunucu Adı</TableHead>
            <TableHead className="w-[110px]">Platform</TableHead>
            <TableHead className="w-[220px]">Yedekleme Görevi (Job)</TableHead>
            <TableHead className="w-[120px]">Disk Boyutu</TableHead>
            <TableHead className="w-[180px]">Son Yedek Zamanı</TableHead>
            <TableHead className="w-[120px]">Geri Yükleme Noktası</TableHead>
            <TableHead className="w-[140px] text-right">RPO Durumu</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {workloads.map((item) => {
            const isCriticalRpo = item.rpoStatus === 'CRITICAL';

            return (
              <TableRow
                key={item.id}
                className={cn(
                  'group transition-colors',
                  isCriticalRpo && 'bg-rose-500/5 hover:bg-rose-500/10'
                )}
              >
                {/* VM Name & Host */}
                <TableCell>
                  <div className="flex items-center space-x-2.5">
                    <div
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-lg border shrink-0',
                        isCriticalRpo
                          ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          : 'border-border bg-muted/40 text-foreground'
                      )}
                    >
                      <Server className="h-4 w-4" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center space-x-1.5">
                        <span className="font-semibold text-sm text-foreground truncate">
                          {item.name}
                        </span>
                        {item.hasImmutableBackup && (
                          <span title="Immutable (Değiştirilemez) Yedek Korumalı">
                            <Lock className="h-3 w-3 text-emerald-500 shrink-0" />
                          </span>
                        )}
                      </div>
                      {item.hostName && (
                        <span className="text-[11px] text-muted-foreground truncate">
                          Host: {item.hostName}
                        </span>
                      )}
                    </div>
                  </div>
                </TableCell>

                {/* Platform Badge */}
                <TableCell>{getPlatformBadge(item.type)}</TableCell>

                {/* Parent Job Name */}
                <TableCell>
                  <div className="flex items-center space-x-1.5 text-xs text-foreground font-medium truncate">
                    <Layers className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{item.jobName || '—'}</span>
                  </div>
                </TableCell>

                {/* Disk Size */}
                <TableCell>
                  <div className="flex items-center space-x-1 text-xs text-foreground font-mono">
                    <HardDrive className="h-3 w-3 text-muted-foreground" />
                    <span>{formatBytes(item.totalSizeBytes || 0)}</span>
                  </div>
                </TableCell>

                {/* Last Backup Time */}
                <TableCell>
                  <div className="flex flex-col text-xs">
                    <span
                      className={cn(
                        'font-medium',
                        isCriticalRpo
                          ? 'text-rose-600 dark:text-rose-400 font-bold'
                          : 'text-foreground'
                      )}
                    >
                      {item.lastBackupTime ? formatRelativeTime(item.lastBackupTime) : 'Hiç yedeklenmedi'}
                    </span>
                    {item.lastBackupTime && (
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(item.lastBackupTime).toLocaleString('tr-TR', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </TableCell>

                {/* Restore Point Count */}
                <TableCell>
                  <div className="flex items-center space-x-1 text-xs font-medium">
                    <History className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{item.restorePointCount} Nokta</span>
                  </div>
                </TableCell>

                {/* RPO Status Badge */}
                <TableCell className="text-right">
                  <RpoBadge
                    status={item.rpoStatus}
                    hours={item.hoursSinceLastBackup}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
