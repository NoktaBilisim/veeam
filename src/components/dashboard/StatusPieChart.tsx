'use client';

import * as React from 'react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { CheckCircle, AlertTriangle, XCircle, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StatusPieChartProps {
  successful: number;
  warning: number;
  failed: number;
  successRate: number;
  slaTarget?: number;
  className?: string;
}

export function StatusPieChart({
  successful,
  warning,
  failed,
  successRate,
  slaTarget = 99.0,
  className,
}: StatusPieChartProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const total = successful + warning + failed;

  const data = [
    { name: 'Başarılı', value: successful, color: '#10B981' }, // Emerald
    { name: 'Uyarı', value: warning, color: '#F59E0B' }, // Amber
    { name: 'Hatalı', value: failed, color: '#EF4444' }, // Rose
  ].filter((item) => item.value > 0);

  // If no data yet
  const chartData = data.length > 0 ? data : [{ name: 'Veri Yok', value: 1, color: '#6B7280' }];

  const isSlaMet = successRate >= slaTarget;

  return (
    <Card className={cn('flex flex-col shadow-sm', className)}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle>Yedekleme Başarı & SLA</CardTitle>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border',
              isSlaMet
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            SLA Hedefi: %{slaTarget.toFixed(1)}
          </span>
        </div>
        <CardDescription>Son 24 saatlik oturum sonuç dağılımı</CardDescription>
      </CardHeader>

      <CardContent className="flex-1 pb-4">
        <div className="relative h-64 w-full flex items-center justify-center">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={90}
                  paddingAngle={data.length > 1 ? 4 : 0}
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0];
                      const val = Number(item.value);
                      const percent = total > 0 ? ((val / total) * 100).toFixed(1) : '0';
                      return (
                        <div className="rounded-lg border border-border bg-card p-2 shadow-md text-xs">
                          <p className="font-semibold text-foreground">{item.name}</p>
                          <p className="text-muted-foreground">
                            {val} Oturum (%{percent})
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-44 w-44 rounded-full border-8 border-muted animate-pulse" />
          )}

          {/* Center SLA Percentage */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Başarı Oranı
            </span>
            <span
              className={cn(
                'text-3xl font-extrabold tracking-tight',
                isSlaMet ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              )}
            >
              %{successRate.toFixed(1)}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {total} Toplam Oturum
            </span>
          </div>
        </div>

        {/* Legend / Metrics breakdown */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border">
          <div className="flex flex-col items-center p-2 rounded-md bg-emerald-500/5 text-center">
            <div className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
              <CheckCircle className="h-3.5 w-3.5" />
              <span>Başarılı</span>
            </div>
            <span className="text-lg font-bold text-foreground mt-0.5">{successful}</span>
          </div>

          <div className="flex flex-col items-center p-2 rounded-md bg-amber-500/5 text-center">
            <div className="flex items-center space-x-1 text-amber-600 dark:text-amber-400 text-xs font-medium">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Uyarı</span>
            </div>
            <span className="text-lg font-bold text-foreground mt-0.5">{warning}</span>
          </div>

          <div className="flex flex-col items-center p-2 rounded-md bg-rose-500/5 text-center">
            <div className="flex items-center space-x-1 text-rose-600 dark:text-rose-400 text-xs font-medium">
              <XCircle className="h-3.5 w-3.5" />
              <span>Hatalı</span>
            </div>
            <span className="text-lg font-bold text-foreground mt-0.5">{failed}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
