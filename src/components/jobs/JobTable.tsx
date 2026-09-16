import * as React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { JobStatusBadge } from './JobStatusBadge';
import { VeeamJob } from '@/types/veeam';
import { formatBytes, formatDuration, formatRelativeTime } from '@/lib/utils';
import { Terminal, Calendar, Clock, HardDrive, Gauge, ShieldAlert } from 'lucide-react';

export interface JobTableProps {
  jobs: VeeamJob[];
  onViewSession: (sessionId: string) => void;
}

export function JobTable({ jobs, onViewSession }: JobTableProps) {
  return (
    <div className="rounded-lg border border-border bg-card shadow-sm overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[280px]">Görev Adı & Türü</TableHead>
            <TableHead className="w-[120px]">Durum</TableHead>
            <TableHead className="w-[160px]">Son Çalışma</TableHead>
            <TableHead className="w-[110px]">Süre</TableHead>
            <TableHead className="w-[140px]">Transfer Boyutu</TableHead>
            <TableHead className="w-[120px]">Ort. Hız</TableHead>
            <TableHead className="text-right w-[110px]">İşlem</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job) => {
            const status = (job.status || job.lastResultName || 'Success') as string;
            const sessionId = job.lastSessionId;

            return (
              <TableRow key={job.id} className="group">
                {/* Job Name & Type */}
                <TableCell>
                  <div className="flex flex-col space-y-0.5">
                    <span className="font-semibold text-foreground text-sm group-hover:text-primary transition-colors">
                      {job.name}
                    </span>
                    <div className="flex items-center space-x-2 text-[11px] text-muted-foreground">
                      <span className="rounded bg-muted px-1.5 py-0.2 font-medium">
                        {job.typeName || String(job.type)}
                      </span>
                      {job.nextRun && (
                        <span className="hidden sm:inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          <span>Sonraki: {formatRelativeTime(job.nextRun)}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </TableCell>

                {/* Status Badge */}
                <TableCell>
                  <JobStatusBadge status={status} />
                </TableCell>

                {/* Last Run Start / End */}
                <TableCell>
                  <div className="flex flex-col text-xs">
                    <span className="font-medium text-foreground">
                      {job.lastRunStart ? formatRelativeTime(job.lastRunStart) : '—'}
                    </span>
                    {job.lastRunStart && (
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(job.lastRunStart).toLocaleTimeString('tr-TR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </TableCell>

                {/* Duration */}
                <TableCell>
                  <div className="flex items-center space-x-1 text-xs text-foreground font-mono">
                    <Clock className="h-3 w-3 text-muted-foreground" />
                    <span>{formatDuration(job.durationSeconds)}</span>
                  </div>
                </TableCell>

                {/* Transferred / Processed Size */}
                <TableCell>
                  <div className="flex flex-col text-xs font-mono">
                    <span className="font-semibold text-foreground">
                      {formatBytes(job.dataSizeBytes || 0)}
                    </span>
                    {job.totalSizeBytes > 0 && (
                      <span className="text-[11px] text-muted-foreground">
                        / {formatBytes(job.totalSizeBytes)}
                      </span>
                    )}
                  </div>
                </TableCell>

                {/* Avg Speed */}
                <TableCell>
                  <div className="flex items-center space-x-1 text-xs font-mono text-muted-foreground">
                    <Gauge className="h-3 w-3" />
                    <span>
                      {job.avgSpeedBps ? `${formatBytes(job.avgSpeedBps)}/s` : '—'}
                    </span>
                  </div>
                </TableCell>

                {/* Action: View Session Log */}
                <TableCell className="text-right">
                  {sessionId ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onViewSession(sessionId)}
                      className="h-8 gap-1.5 px-2.5 text-xs hover:bg-primary/10 hover:text-primary hover:border-primary/30"
                      title="Oturum Detayı ve Logları Göster"
                      aria-label={`${job.name} loglarını göster`}
                    >
                      <Terminal className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Log</span>
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
