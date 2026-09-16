import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-muted/70', className)}
      {...props}
    />
  );
}

export function CardSkeleton({ count = 1, className }: { count?: number; className?: string }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className={cn(
            'rounded-lg border border-border bg-card p-5 shadow-sm space-y-3',
            className
          )}
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
          <Skeleton className="h-8 w-20" />
          <div className="flex items-center space-x-2">
            <Skeleton className="h-3 w-36" />
          </div>
        </div>
      ))}
    </>
  );
}

export function TableSkeleton({
  rows = 5,
  cols = 6,
  className,
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) {
  return (
    <div className={cn('w-full rounded-lg border border-border bg-card overflow-hidden', className)}>
      <div className="p-4 border-b border-border bg-muted/40 flex items-center justify-between">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-8 w-60" />
      </div>
      <div className="p-4 space-y-4">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="flex items-center space-x-4">
            {Array.from({ length: cols }).map((_, cIdx) => (
              <Skeleton
                key={cIdx}
                className={cn('h-4', cIdx === 0 ? 'w-1/4' : 'flex-1')}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartSkeleton({ height = 280, className }: { height?: number; className?: string }) {
  return (
    <div
      className={cn(
        'w-full rounded-lg border border-border bg-card p-5 space-y-4 shadow-sm',
        className
      )}
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div
        className="w-full rounded bg-muted/40 animate-pulse flex items-end justify-between p-4 gap-2"
        style={{ height }}
      >
        {Array.from({ length: 12 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-muted-foreground/20 rounded-t w-full"
            style={{
              height: `${Math.max(20, Math.floor(Math.sin(idx) * 40 + 50))}%`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
