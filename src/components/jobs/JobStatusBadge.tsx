import * as React from 'react';
import { Badge } from '@/components/ui/Badge';
import { JobStatus } from '@/types/veeam';

export interface JobStatusBadgeProps {
  status: JobStatus | string;
  className?: string;
}

export function JobStatusBadge({ status, className }: JobStatusBadgeProps) {
  const normalized = (status || '').toLowerCase();

  if (normalized === 'success' || normalized === '0') {
    return (
      <Badge variant="success" dot className={className}>
        Başarılı
      </Badge>
    );
  }

  if (normalized === 'warning' || normalized === '1') {
    return (
      <Badge variant="warning" dot className={className}>
        Uyarı
      </Badge>
    );
  }

  if (normalized === 'failed' || normalized === '2') {
    return (
      <Badge variant="danger" dot className={className}>
        Hata
      </Badge>
    );
  }

  if (normalized === 'running' || normalized === '-1' || normalized === 'working') {
    return (
      <Badge variant="info" dot className={className}>
        Çalışıyor
      </Badge>
    );
  }

  return (
    <Badge variant="secondary" className={className}>
      {status || 'Bilinmiyor'}
    </Badge>
  );
}
