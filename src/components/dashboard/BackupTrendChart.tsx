'use client';

import * as React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { HourlyTrendItem } from '@/types/veeam';
import { formatBytes, cn } from '@/lib/utils';
import { Activity } from 'lucide-react';

export interface BackupTrendChartProps {
  data: HourlyTrendItem[];
  range?: '24h' | '7d' | '30d';
  onRangeChange?: (range: '24h' | '7d' | '30d') => void;
  className?: string;
}

export function BackupTrendChart({
  data,
  range = '24h',
  onRangeChange,
  className,
}: BackupTrendChartProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const formattedData = data.map((item) => ({
    name: item.label || item.hour || item.timestamp,
    Başarılı: item.success,
    Uyarı: item.warning,
    Hatalı: item.failed,
    transferred: item.transferredBytes,
  }));

  return (
    <Card className={cn('flex flex-col shadow-sm', className)}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <div className="flex items-center space-x-2">
            <CardTitle>Yedekleme Oturum Trendi</CardTitle>
            <Activity className="h-4 w-4 text-primary" />
          </div>
          <CardDescription>Saatlik başarılı, uyarı ve hatalı oturum dağılımı</CardDescription>
        </div>

        {onRangeChange && (
          <div className="flex items-center rounded-md border border-border bg-background p-1 text-xs">
            {(['24h', '7d', '30d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => onRangeChange(r)}
                className={cn(
                  'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  range === r
                    ? 'bg-primary text-primary-foreground font-bold shadow-xs'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                {r === '24h' ? '24 Saat' : r === '7d' ? '7 Gün' : '30 Gün'}
              </button>
            ))}
          </div>
        )}
      </CardHeader>

      <CardContent className="flex-1 pb-4">
        <div className="h-72 w-full pt-2">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={formattedData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                barSize={14}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border/60" />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: 'currentColor' }}
                  className="text-muted-foreground"
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: 'currentColor' }}
                  className="text-muted-foreground"
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: 'currentColor', className: 'text-muted/30' }}
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const success = Number(payload.find((p) => p.dataKey === 'Başarılı')?.value || 0);
                      const warning = Number(payload.find((p) => p.dataKey === 'Uyarı')?.value || 0);
                      const failed = Number(payload.find((p) => p.dataKey === 'Hatalı')?.value || 0);
                      const total = success + warning + failed;
                      const rawTransferred = payload[0]?.payload?.transferred;

                      return (
                        <div className="rounded-lg border border-border bg-card p-3 shadow-lg text-xs space-y-1">
                          <p className="font-semibold text-foreground border-b border-border pb-1">
                            Zaman: {label}
                          </p>
                          <div className="space-y-0.5 pt-1">
                            <div className="flex justify-between gap-4 text-emerald-600 dark:text-emerald-400">
                              <span>Başarılı:</span>
                              <span className="font-bold">{success}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-amber-600 dark:text-amber-400">
                              <span>Uyarı:</span>
                              <span className="font-bold">{warning}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-rose-600 dark:text-rose-400">
                              <span>Hatalı:</span>
                              <span className="font-bold">{failed}</span>
                            </div>
                            {rawTransferred !== undefined && (
                              <div className="flex justify-between gap-4 text-muted-foreground pt-1 border-t border-border">
                                <span>Aktarılan Veri:</span>
                                <span className="font-semibold text-foreground">{formatBytes(rawTransferred)}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend
                  wrapperStyle={{ paddingTop: '10px', fontSize: '12px' }}
                  iconType="circle"
                />
                <Bar dataKey="Başarılı" stackId="a" fill="#10B981" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Uyarı" stackId="a" fill="#F59E0B" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Hatalı" stackId="a" fill="#EF4444" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full w-full rounded bg-muted/20 animate-pulse" />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
