'use client';

import * as React from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { RepositoryGrid } from '@/components/repositories/RepositoryGrid';
import { Input } from '@/components/ui/Input';
import { CardSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { BackupRepository } from '@/types/veeam';
import { formatBytes } from '@/lib/utils';
import { Database, HardDrive, ShieldCheck, AlertTriangle } from 'lucide-react';

export default function RepositoriesPage() {
  const [repositories, setRepositories] = React.useState<BackupRepository[]>([]);
  const [searchTerm, setSearchTerm] = React.useState<string>('');
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState<boolean>(false);

  const fetchRepositories = React.useCallback(async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    try {
      const res = await fetch('/api/v1/repositories');
      if (!res.ok) {
        throw new Error(`Depolama alanları yüklenemedi (HTTP ${res.status})`);
      }
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setRepositories(json.data);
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
  }, []);

  React.useEffect(() => {
    fetchRepositories();
  }, [fetchRepositories]);

  const filteredRepos = React.useMemo(() => {
    if (!searchTerm) return repositories;
    const term = searchTerm.toLowerCase();
    return repositories.filter(
      (r) => r.name.toLowerCase().includes(term) || r.path.toLowerCase().includes(term)
    );
  }, [repositories, searchTerm]);

  // Overall calculations
  const totalCapacity = repositories.reduce((acc, r) => acc + (r.capacityBytes || 0), 0);
  const totalUsed = repositories.reduce((acc, r) => acc + (r.usedSpaceBytes || 0), 0);
  const totalFree = repositories.reduce((acc, r) => acc + (r.freeSpaceBytes || 0), 0);
  const averageUsagePercent = totalCapacity > 0 ? (totalUsed / totalCapacity) * 100 : 0;

  return (
    <AppLayout
      headerProps={{
        title: 'Depolama Alanları (Repositories)',
        subtitle: 'Veeam Backup Repository kapasite dolulukları ve SOBR durumları',
        onRefresh: () => fetchRepositories(true),
        isRefreshing,
      }}
    >
      <div className="space-y-5">
        {/* Top Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-lg border border-border bg-card p-4 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-muted-foreground uppercase">Toplam Depo</div>
              <div className="text-2xl font-bold text-foreground mt-0.5">{repositories.length}</div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <Database className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-muted-foreground uppercase">Toplam Kapasite</div>
              <div className="text-2xl font-bold text-foreground mt-0.5 truncate">
                {formatBytes(totalCapacity)}
              </div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
              <HardDrive className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-muted-foreground uppercase">Kullanılan Alan</div>
              <div className="text-2xl font-bold text-foreground mt-0.5 truncate">
                {formatBytes(totalUsed)}
              </div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-muted-foreground uppercase">Toplam Boş Alan</div>
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 truncate">
                {formatBytes(totalFree)}
              </div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Depo Havuzları</h2>
          <div className="w-72">
            <Input
              isSearch
              placeholder="Depo adı veya yol ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClear={() => setSearchTerm('')}
            />
          </div>
        </div>

        {/* 1. Loading State */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <CardSkeleton count={6} />
          </div>
        )}

        {/* 2. Error State */}
        {!loading && error && (
          <ErrorState
            title="Depolama Bilgileri Alınamadı"
            message={error}
            onRetry={() => fetchRepositories(true)}
            isRetrying={isRefreshing}
          />
        )}

        {/* 3. Empty State */}
        {!loading && !error && filteredRepos.length === 0 && (
          <EmptyState
            title="Depo Bulunamadı"
            description={
              searchTerm
                ? 'Arama kriterine uygun depolama alanı bulunamadı.'
                : 'Tanımlanmış herhangi bir backup repository bulunamadı.'
            }
            actionLabel="Aramayı Sıfırla"
            onAction={() => setSearchTerm('')}
          />
        )}

        {/* 4. Success State */}
        {!loading && !error && filteredRepos.length > 0 && (
          <RepositoryGrid repositories={filteredRepos} />
        )}
      </div>
    </AppLayout>
  );
}
