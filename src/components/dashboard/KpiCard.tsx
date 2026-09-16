import * as React from 'react';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';

export interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive?: boolean;
    label?: string;
  };
  statusColor?: 'emerald' | 'amber' | 'rose' | 'blue' | 'indigo' | 'slate';
  badge?: string;
  className?: string;
  onClick?: () => void;
}

export function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  statusColor = 'blue',
  badge,
  className,
  onClick,
}: KpiCardProps) {
  const colorMap = {
    emerald: {
      bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      icon: 'text-emerald-600 dark:text-emerald-400',
      border: 'hover:border-emerald-500/50',
    },
    amber: {
      bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      icon: 'text-amber-600 dark:text-amber-400',
      border: 'hover:border-amber-500/50',
    },
    rose: {
      bg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
      icon: 'text-rose-600 dark:text-rose-400',
      border: 'hover:border-rose-500/50',
    },
    blue: {
      bg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
      icon: 'text-blue-600 dark:text-blue-400',
      border: 'hover:border-blue-500/50',
    },
    indigo: {
      bg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
      icon: 'text-indigo-600 dark:text-indigo-400',
      border: 'hover:border-indigo-500/50',
    },
    slate: {
      bg: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
      icon: 'text-slate-600 dark:text-slate-400',
      border: 'hover:border-slate-500/50',
    },
  };

  const scheme = colorMap[statusColor] || colorMap.blue;

  return (
    <Card
      onClick={onClick}
      className={cn(
        'relative overflow-hidden transition-all duration-200 shadow-xs hover:shadow-md',
        scheme.border,
        onClick && 'cursor-pointer active:scale-[0.99]',
        className
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {title}
          </span>
          <div className={cn('flex h-10 w-10 items-center justify-center rounded-lg border', scheme.bg)}>
            <Icon className={cn('h-5 w-5', scheme.icon)} />
          </div>
        </div>

        <div className="mt-3 flex items-baseline justify-between">
          <div className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {value}
          </div>
          {badge && (
            <span className="rounded px-2 py-0.5 text-xs font-semibold bg-muted text-muted-foreground">
              {badge}
            </span>
          )}
        </div>

        {(subtitle || trend) && (
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            {subtitle && <span className="truncate">{subtitle}</span>}
            {trend && (
              <span
                className={cn(
                  'font-medium ml-auto flex items-center gap-1',
                  trend.isPositive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                )}
              >
                {trend.value}
                {trend.label && <span className="text-muted-foreground">{trend.label}</span>}
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
