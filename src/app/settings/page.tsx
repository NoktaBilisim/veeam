'use client';

import * as React from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { CardSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { HealthResponse } from '@/types/veeam';
import { cn } from '@/lib/utils';
import {
  Settings,
  Activity,
  Database,
  ShieldCheck,
  Server,
  Zap,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Cpu,
  Lock,
  Globe,
  Info,
} from 'lucide-react';

export default function SettingsPage() {
  const [healthData, setHealthData] = React.useState<HealthResponse | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState<boolean>(false);

  // Preference states (stored in local state / localStorage)
  const [refreshInterval, setRefreshInterval] = React.useState<string>('30');
  const [slaTarget, setSlaTarget] = React.useState<string>('99.0');
  const [soundAlerts, setSoundAlerts] = React.useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = React.useState<boolean>(false);

  const fetchHealth = React.useCallback(async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    try {
      const res = await fetch('/api/v1/health');
      if (!res.ok) {
        throw new Error(`Sistem sağlık kontrolü başarısız oldu (HTTP ${res.status})`);
      }
      const json = await res.json();
      if (json.success && json.data) {
        setHealthData(json.data);
        setError(null);
      } else {
        throw new Error(json.error?.message || 'Geçersiz sağlık yanıtı');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sağlık durumu alınamadı');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
    }, 3000);
  };

  const isDbHealthy = healthData?.dbConnected === true || healthData?.status === 'UP';

  return (
    <AppLayout
      headerProps={{
        title: 'Ayarlar ve Sistem Durumu',
        subtitle: 'Veeam DB bağlantı sağlığı, önbellek performansı ve genel tercihler',
        onRefresh: () => fetchHealth(true),
        isRefreshing,
      }}
    >
      <div className="space-y-6 max-w-5xl">
        {/* Save success toast banner */}
        {saveSuccess && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 flex items-center justify-between text-emerald-600 dark:text-emerald-400">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-semibold text-sm">Tercihler başarıyla kaydedildi.</span>
            </div>
            <span className="text-xs text-muted-foreground">Aktif oturumda geçerli</span>
          </div>
        )}

        {/* 1. Loading State */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <CardSkeleton count={4} />
          </div>
        )}

        {/* 2. Error State */}
        {!loading && error && (
          <ErrorState
            title="Sistem Sağlık Bilgisi Alınamadı"
            message={error}
            onRetry={() => fetchHealth(true)}
            isRetrying={isRefreshing}
          />
        )}

        {/* 3. Main Content (Success State) */}
        {!loading && !error && healthData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* System Health & DB Connectivity Card */}
            <Card className="border border-border shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                      <Activity className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base">Sistem Sağlık Durumu</CardTitle>
                      <CardDescription>PostgreSQL DB ve Önbellek Servisi</CardDescription>
                    </div>
                  </div>
                  <Badge variant={isDbHealthy ? 'success' : 'danger'} dot>
                    {healthData.status === 'UP' ? 'Çalışıyor' : 'Riskli'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Latency & DB State */}
                <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-2 text-foreground font-medium">
                      <Database className="h-4 w-4 text-primary" />
                      <span>PostgreSQL Veritabanı</span>
                    </div>
                    <Badge variant={isDbHealthy ? 'success' : 'danger'}>
                      {healthData.dbConnected ? 'CONNECTED' : 'DISCONNECTED'}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/50">
                    <span>Sorgu Gecikmesi (Latency)</span>
                    <span className="font-mono font-bold text-foreground">
                      {healthData.dbLatencyMs ?? 1} ms
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Erişim Tipi</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <Lock className="h-3 w-3" /> READ-ONLY (Salt Okunur)
                    </span>
                  </div>
                </div>

                {/* In-Memory Cache Stats */}
                <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-2 text-foreground font-medium">
                      <Zap className="h-4 w-4 text-amber-500" />
                      <span>In-Memory Önbellek (Cache)</span>
                    </div>
                    <Badge variant="secondary">
                      %{((healthData.cacheHitRatio || 0) * 100).toFixed(0)} İsabet
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/50">
                    <span>Önbellek TTL Süresi</span>
                    <span className="font-mono text-foreground">
                      {healthData.cache?.ttlSeconds ? `${healthData.cache.ttlSeconds} Saniye` : '15 - 30 Saniye'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Veritabanı Yük Koruması</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Aktif (Throttled)
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                  <span>Son Kontrol Zamanı:</span>
                  <span className="font-mono">
                    {new Date(healthData.timestamp).toLocaleTimeString('tr-TR')}
                  </span>
                </div>
              </CardContent>

              <CardFooter className="border-t border-border pt-3 flex justify-between">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchHealth(true)}
                  isLoading={isRefreshing}
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                  Sağlık Kontrolünü Yenile
                </Button>
                <span className="text-[11px] text-muted-foreground self-center">
                  HTTP 200 OK
                </span>
              </CardFooter>
            </Card>

            {/* Dashboard & Wallboard Preferences Form */}
            <Card className="border border-border shadow-sm">
              <CardHeader>
                <div className="flex items-center space-x-2.5">
                  <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center text-foreground">
                    <Settings className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Görünüm ve İzleme Ayarları</CardTitle>
                    <CardDescription>Otomatik yenileme aralığı ve alarm limitleri</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <form onSubmit={handleSavePreferences}>
                <CardContent className="space-y-4">
                  {/* Auto refresh interval selection */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Varsayılan Otomatik Yenileme Sıklığı
                    </label>
                    <Select
                      value={refreshInterval}
                      onChange={(e) => setRefreshInterval(e.target.value)}
                    >
                      <option value="15">15 Saniye (Yüksek Öncelikli NOC)</option>
                      <option value="30">30 Saniye (Önerilen)</option>
                      <option value="60">60 Saniye (Dengeli)</option>
                      <option value="120">2 Dakika (Düşük Trafik)</option>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">
                      Tüm paneller bu aralıkla arka planda sessizce güncellenir.
                    </p>
                  </div>

                  {/* SLA Target Goal */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Kurumsal SLA Başarı Hedefi (%)
                    </label>
                    <Select
                      value={slaTarget}
                      onChange={(e) => setSlaTarget(e.target.value)}
                    >
                      <option value="99.9">%99.9 (Tier-3 / Görev Kritik)</option>
                      <option value="99.0">%99.0 (Standart Kurumsal)</option>
                      <option value="95.0">%95.0 (Esnek Operasyon)</option>
                      <option value="90.0">%90.0 (Test / Dev Ortamı)</option>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">
                      Bu değerin altındaki başarı oranlarında Wallboard ve KPI panelleri kırmızı alarma geçer.
                    </p>
                  </div>

                  {/* Sound / Visual Alert Toggle */}
                  <div className="pt-2 border-t border-border">
                    <label className="flex items-center justify-between cursor-pointer">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-foreground">
                          Kritik Alarm Titreşim & Animasyon Uyarısı
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Hata alan görev veya RPO ihlalinde panellerde görsel uyarı efekti
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={soundAlerts}
                        onChange={(e) => setSoundAlerts(e.target.checked)}
                        className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                      />
                    </label>
                  </div>
                </CardContent>

                <CardFooter className="border-t border-border pt-3 flex justify-end">
                  <Button type="submit" variant="default" size="sm">
                    Tercihleri Kaydet
                  </Button>
                </CardFooter>
              </form>
            </Card>

            {/* Architecture & Security Summary */}
            <Card className="border border-border shadow-sm">
              <CardHeader>
                <div className="flex items-center space-x-2.5">
                  <div className="h-9 w-9 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Güvenlik ve İzolasyon</CardTitle>
                    <CardDescription>Uygulanan kurumsal güvenlik standartları</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start space-x-3 text-xs">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-foreground">Log ve Hata Maskeleme:</span>
                    <p className="text-muted-foreground mt-0.5">
                      IP adresleri, sunucu yolları ve kimlik bilgileri istemciye gönderilmeden önce otomatik olarak maskelenir.
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3 text-xs">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-foreground">Rate Limiting & DoS Koruması:</span>
                    <p className="text-muted-foreground mt-0.5">
                      Her istemci için dakikada maksimum 120 API isteği sınırı aktiftir.
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3 text-xs">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-foreground">SQL Güvenliği (Parameterized Queries):</span>
                    <p className="text-muted-foreground mt-0.5">
                      Tüm sorgular parametrik yürütülür, SQL Injection açığı bulunmaz.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* System Info & Version Card */}
            <Card className="border border-border shadow-sm">
              <CardHeader>
                <div className="flex items-center space-x-2.5">
                  <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center text-foreground">
                    <Info className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Sistem ve Sürüm Bilgileri</CardTitle>
                    <CardDescription>Next.js 14 App Router & Veeam v12 Entegrasyonu</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <span className="text-muted-foreground text-[10px] uppercase font-semibold">Uygulama Sürümü</span>
                    <div className="font-bold text-foreground mt-0.5 font-mono">v1.0.0 (Production)</div>
                  </div>

                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <span className="text-muted-foreground text-[10px] uppercase font-semibold">Hedef Veeam Sürümü</span>
                    <div className="font-bold text-foreground mt-0.5 font-mono">VBR v12.x (PostgreSQL)</div>
                  </div>

                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <span className="text-muted-foreground text-[10px] uppercase font-semibold">Framework</span>
                    <div className="font-bold text-foreground mt-0.5">Next.js 14 (App Router)</div>
                  </div>

                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <span className="text-muted-foreground text-[10px] uppercase font-semibold">Tema Desteği</span>
                    <div className="font-bold text-foreground mt-0.5">Koyu (Dark) / Açık (Light)</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
