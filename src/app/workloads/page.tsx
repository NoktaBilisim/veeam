'use client';

import * as React from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { WorkloadTable } from '@/components/workloads/WorkloadTable';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { TableSkeleton, CardSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProtectedWorkload, PaginationMeta } from '@/types/veeam';
import { formatBytes, cn } from '@/lib/utils';
import {
  Server,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  HardDrive,
  Filter,
} from 'lucide-react';

export default function WorkloadsPage() {
  const [workloads, setWorkloads] = React.useState<ProtectedWorkload[]>([]);
  const [pagination, setPagination] = React.useState<PaginationMeta>({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 1,
  });
  const [rpoViolationOnly, setRpoViolationOnly] = React.useState<boolean>(false);
  const [searchTerm, setSearchTerm] = React.useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = React.useState<string>('');
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState<boolean>(false);

  // Debounce search input (300ms)
  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPagination((prev) => ({ ...prev, page: 1 }));
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const fetchWorkloads = React.useCallback(
    async (isManual = false) => {
      if (isManual) setIsRefreshing(true);
      try {
        const queryParams = new URLSearchParams({
          rpoViolation: rpoViolationOnly ? 'true' : 'false',
          search: debouncedSearch,
          page: pagination.page.toString(),
          limit: pagination.limit.toString(),
        });

        const res = await fetch(`/api/v1/workloads?${queryParams.toString()}`);
        if (!res.ok) {
          throw new Error(`Korunan sunucular yüklenemedi (HTTP ${res.status})`);
        }
        const json = await res.json();
        if (json.success) {
          setWorkloads(json.data || []);
          if (json.pagination) {
            setPagination(json.pagination);
          }
          setError(null);
        } else {
          throw new Error(json.error?.message || 'Geçersiz veri formatı');
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu');
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [rpoViolationOnly, debouncedSearch, pagination.page, pagination.limit]
  );

  React.useEffect(() => {
    fetchWorkloads();
  }, [fetchWorkloads]);

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  // KPI calculations on current list
  const totalCount = pagination.total || workloads.length;
  const okCount = workloads.filter((w) => w.rpoStatus === 'OK').length;
  const warningCount = workloads.filter((w) => w.rpoStatus === 'WARNING').length;
  const criticalCount = workloads.filter((w) => w.rpoStatus === 'CRITICAL').length;
  const totalDiskBytes = workloads.reduce((sum, item) => sum + (item.totalSizeBytes || 0), 0);

  return (
    <AppLayout
      headerProps={{
        title: 'Korunan Sunucular & RPO Takibi',
        subtitle: 'Sanal makineler, fiziksel sunucular ve geri yükleme noktası uygunlukları',
        onRefresh: () => fetchWorkloads(true),
        isRefreshing,
      }}
    >
      <div className="space-y-4">
        {/* KPI Mini Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-lg border border-border bg-card p-3.5 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium text-muted-foreground uppercase">Toplam İş Yükü</div>
              <div className="text-xl font-bold text-foreground mt-0.5">{totalCount}</div>
            </div>
            <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <Server className="h-4 w-4" />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-3.5 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium text-muted-foreground uppercase">RPO Uyumlu (&lt;24s)</div>
              <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{okCount}</div>
            </div>
            <div className="h-9 w-9 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-3.5 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium text-muted-foreground uppercase">RPO İhlali / Risk</div>
              <div className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                {criticalCount + warningCount}
              </div>
            </div>
            <div className="h-9 w-9 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-600">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-3.5 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium text-muted-foreground uppercase">Toplam Disk Alanı</div>
              <div className="text-xl font-bold text-foreground mt-0.5 truncate">
                {formatBytes(totalDiskBytes)}
              </div>
            </div>
            <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
              <HardDrive className="h-4 w-4" />
            </div>
          </div>
        </div>

        {/* Filters and Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* RPO violation filter switch */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                setRpoViolationOnly(false);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-all border',
                !rpoViolationOnly
                  ? 'bg-card border-border text-foreground font-semibold shadow-xs'
                  : 'bg-muted/30 border-transparent text-muted-foreground hover:bg-muted'
              )}
            >
              Tüm Sunucular ({totalCount})
            </button>

            <button
              onClick={() => {
                setRpoViolationOnly(true);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-all border flex items-center gap-1.5',
                rpoViolationOnly
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-400 font-bold shadow-xs'
                  : 'bg-muted/30 border-transparent text-rose-600/80 hover:bg-rose-500/10'
              )}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Yalnızca RPO İhlalleri (&gt;24s)</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="w-full md:w-72">
            <Input
              isSearch
              placeholder="VM adı veya host ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClear={() => setSearchTerm('')}
            />
          </div>
        </div>

        {/* 1. Loading State */}
        {loading && <TableSkeleton rows={10} cols={7} />}

        {/* 2. Error State */}
        {!loading && error && (
          <ErrorState
            title="Sunucu Listesi Alınamadı"
            message={error}
            onRetry={() => fetchWorkloads(true)}
            isRetrying={isRefreshing}
          />
        )}

        {/* 3. Empty State */}
        {!loading && !error && workloads.length === 0 && (
          <EmptyState
            title="İş Yükü Bulunamadı"
            description={
              rpoViolationOnly
                ? 'Harika! 24 saatten eski veya korumasız herhangi bir sunucu/VM bulunmuyor.'
                : 'Aradığınız kriterlere uygun sanal makine veya sunucu kaydı bulunamadı.'
            }
            actionLabel={rpoViolationOnly ? 'Tüm Sunucuları Göster' : 'Aramayı Temizle'}
            onAction={() => {
              setRpoViolationOnly(false);
              setSearchTerm('');
            }}
          />
        )}

        {/* 4. Success State */}
        {!loading && !error && workloads.length > 0 && (
          <div className="space-y-3">
            <WorkloadTable workloads={workloads} />

            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              pageSize={pagination.limit}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
