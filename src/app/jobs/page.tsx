'use client';

import * as React from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { JobTable } from '@/components/jobs/JobTable';
import { SessionDetailDrawer } from '@/components/jobs/SessionDetailDrawer';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { TableSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { VeeamJob, PaginationMeta } from '@/types/veeam';
import { cn } from '@/lib/utils';
import { Layers, CheckCircle2, AlertTriangle, XCircle, PlayCircle, Search } from 'lucide-react';

export default function JobsPage() {
  const [jobs, setJobs] = React.useState<VeeamJob[]>([]);
  const [pagination, setPagination] = React.useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [searchTerm, setSearchTerm] = React.useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = React.useState<string>('');
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState<boolean>(false);
  const [selectedSessionId, setSelectedSessionId] = React.useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState<boolean>(false);

  // Debounce search input (300ms)
  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPagination((prev) => ({ ...prev, page: 1 }));
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const fetchJobs = React.useCallback(
    async (isManual = false) => {
      if (isManual) setIsRefreshing(true);
      try {
        const queryParams = new URLSearchParams({
          status: statusFilter,
          search: debouncedSearch,
          page: pagination.page.toString(),
          limit: pagination.limit.toString(),
        });

        const res = await fetch(`/api/v1/jobs?${queryParams.toString()}`);
        if (!res.ok) {
          throw new Error(`Yedekleme görevleri yüklenemedi (HTTP ${res.status})`);
        }
        const json = await res.json();
        if (json.success) {
          setJobs(json.data || []);
          if (json.pagination) {
            setPagination(json.pagination);
          }
          setError(null);
        } else {
          throw new Error(json.error?.message || 'Geçersiz veri biçimi');
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu');
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [statusFilter, debouncedSearch, pagination.page, pagination.limit]
  );

  React.useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const handleStatusChange = (newStatus: string) => {
    setStatusFilter(newStatus);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleViewSession = (sessionId: string) => {
    setSelectedSessionId(sessionId);
    setDrawerOpen(true);
  };

  const filterTabs = [
    { id: 'all', label: 'Tüm Görevler', icon: Layers },
    { id: 'success', label: 'Başarılı', icon: CheckCircle2, color: 'text-emerald-500' },
    { id: 'warning', label: 'Uyarı', icon: AlertTriangle, color: 'text-amber-500' },
    { id: 'failed', label: 'Hatalı', icon: XCircle, color: 'text-rose-500' },
    { id: 'running', label: 'Çalışan', icon: PlayCircle, color: 'text-blue-500' },
  ];

  return (
    <AppLayout
      headerProps={{
        title: 'Yedekleme İşleri',
        subtitle: 'Veeam Backup & Replication görevleri, son oturum sonuçları ve logları',
        onRefresh: () => fetchJobs(true),
        isRefreshing,
      }}
    >
      <div className="space-y-4">
        {/* Controls: Filter Tabs & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center space-x-1 overflow-x-auto rounded-lg border border-border bg-muted/30 p-1">
            {filterTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleStatusChange(tab.id)}
                  className={cn(
                    'flex items-center space-x-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all',
                    isActive
                      ? 'bg-card text-foreground font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                  )}
                >
                  <Icon className={cn('h-3.5 w-3.5', tab.color)} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="w-full md:w-72">
            <Input
              isSearch
              placeholder="Görev adı veya tip ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClear={() => setSearchTerm('')}
            />
          </div>
        </div>

        {/* 1. Loading State */}
        {loading && <TableSkeleton rows={8} cols={7} />}

        {/* 2. Error State */}
        {!loading && error && (
          <ErrorState
            title="Görevler Yüklenemedi"
            message={error}
            onRetry={() => fetchJobs(true)}
            isRetrying={isRefreshing}
          />
        )}

        {/* 3. Empty State */}
        {!loading && !error && jobs.length === 0 && (
          <EmptyState
            title="Kayıt Bulunamadı"
            description={
              searchTerm || statusFilter !== 'all'
                ? 'Arama ve filtre kriterlerinize uygun yedekleme işi bulunamadı.'
                : 'Tanımlanmış herhangi bir yedekleme görevi bulunmuyor.'
            }
            actionLabel="Filtreleri Sıfırla"
            onAction={() => {
              setSearchTerm('');
              setStatusFilter('all');
            }}
          />
        )}

        {/* 4. Success State */}
        {!loading && !error && jobs.length > 0 && (
          <div className="space-y-3">
            <JobTable jobs={jobs} onViewSession={handleViewSession} />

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

      {/* Session Detail Log Drawer */}
      <SessionDetailDrawer
        sessionId={selectedSessionId}
        isOpen={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedSessionId(null);
        }}
      />
    </AppLayout>
  );
}
