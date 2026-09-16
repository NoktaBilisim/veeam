import * as React from 'react';
import { Badge } from '@/components/ui/Badge';
import { RpoStatus } from '@/types/veeam';
import { ShieldCheck, ShieldAlert, AlertTriangle } from 'lucide-react';

export interface RpoBadgeProps {
  status: RpoStatus | string;
  hours?: number | null;
  className?: string;
}

export function RpoBadge({ status, hours, className }: RpoBadgeProps) {
  const normalized = (status || '').toUpperCase();

  if (normalized === 'OK') {
    return (
      <Badge variant="success" dot className={className}>
        <ShieldCheck className="h-3 w-3 mr-0.5 inline" />
        <span>RPO Uyumlu</span>
        {hours !== undefined && hours !== null && hours < Infinity && (
          <span className="opacity-80 ml-0.5">({hours}s)</span>
        )}
      </Badge>
    );
  }

  if (normalized === 'WARNING') {
    return (
      <Badge variant="warning" dot className={className}>
        <AlertTriangle className="h-3 w-3 mr-0.5 inline" />
        <span>RPO Riskli</span>
        {hours !== undefined && hours !== null && hours < Infinity && (
          <span className="opacity-80 ml-0.5">({hours}s)</span>
        )}
      </Badge>
    );
  }

  return (
    <Badge variant="danger" dot className={className}>
      <ShieldAlert className="h-3 w-3 mr-0.5 inline" />
      <span>RPO İhlali</span>
      {hours !== undefined && hours !== null && hours < Infinity ? (
        <span className="opacity-80 ml-0.5">({hours}s)</span>
      ) : (
        <span className="opacity-80 ml-0.5">(Yedeksiz)</span>
      )}
    </Badge>
  );
}
