import * as React from 'react';
import { cn } from '@/lib/utils';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
}

export function ErrorState({
  title = 'Veri Yüklenirken Hata Oluştu',
  message = 'Veritabanı veya sunucu ile iletişim kurulurken bir sorun meydana geldi. Lütfen bağlantınızı kontrol edip tekrar deneyin.',
  onRetry,
  isRetrying = false,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        'flex min-h-[320px] flex-col items-center justify-center rounded-lg border border-destructive/30 bg-destructive/5 p-8 text-center shadow-sm',
        className
      )}
      role="alert"
      aria-live="assertive"
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/15 text-destructive">
        <AlertTriangle className="h-7 w-7" />
      </div>

      <h3 className="mb-2 text-lg font-semibold text-foreground tracking-tight">
        {title}
      </h3>

      <p className="mb-6 max-w-md text-sm text-muted-foreground">
        {message}
      </p>

      {onRetry && (
        <Button
          onClick={onRetry}
          disabled={isRetrying}
          variant="destructive"
          className="gap-2"
        >
          <RefreshCw className={cn('h-4 w-4', isRetrying && 'animate-spin')} />
          {isRetrying ? 'Yeniden Deneniyor...' : 'Yeniden Dene'}
        </Button>
      )}
    </div>
  );
}
