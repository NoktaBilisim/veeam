import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number; // 0 - 100
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  colorScheme?: 'auto' | 'emerald' | 'amber' | 'rose' | 'blue';
  pulseOnCritical?: boolean;
}

export function ProgressBar({
  value,
  max = 100,
  size = 'md',
  showLabel = false,
  colorScheme = 'auto',
  pulseOnCritical = true,
  className,
  ...props
}: ProgressBarProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  // Determine color based on threshold or explicit scheme
  let barColor = 'bg-emerald-500';
  let isCritical = false;

  if (colorScheme === 'auto') {
    if (percentage >= 95) {
      barColor = 'bg-rose-500';
      isCritical = true;
    } else if (percentage >= 85) {
      barColor = 'bg-amber-500';
    } else {
      barColor = 'bg-emerald-500';
    }
  } else {
    const schemeMap: Record<string, string> = {
      emerald: 'bg-emerald-500',
      amber: 'bg-amber-500',
      rose: 'bg-rose-500',
      blue: 'bg-blue-500',
    };
    barColor = schemeMap[colorScheme] || 'bg-primary';
  }

  const heightMap = {
    sm: 'h-1.5',
    md: 'h-2.5',
    lg: 'h-4',
  };

  return (
    <div className={cn('w-full', className)} {...props}>
      <div
        className={cn(
          'relative w-full overflow-hidden rounded-full bg-muted',
          heightMap[size]
        )}
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500 ease-out',
            barColor,
            isCritical && pulseOnCritical && 'animate-pulse shadow-sm shadow-rose-500/50'
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {showLabel && (
        <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
          <span>Doluluk</span>
          <span
            className={cn(
              'font-semibold',
              percentage >= 95
                ? 'text-rose-600 dark:text-rose-400'
                : percentage >= 85
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-foreground'
            )}
          >
            %{percentage.toFixed(1)}
          </span>
        </div>
      )}
    </div>
  );
}
