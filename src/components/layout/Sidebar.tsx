'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Layers,
  Server,
  Database,
  Tv,
  Settings,
  ShieldCheck,
  Activity,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Menu,
  X,
} from 'lucide-react';
import { HealthResponse } from '@/types/veeam';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const [health, setHealth] = React.useState<HealthResponse | null>(null);

  // Poll health status every 30s
  React.useEffect(() => {
    let isMounted = true;
    const fetchHealth = async () => {
      try {
        const res = await fetch('/api/v1/health');
        if (res.ok) {
          const data: HealthResponse = await res.json();
          if (isMounted) setHealth(data);
        }
      } catch {
        if (isMounted) {
          setHealth({
            status: 'DOWN',
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            environment: 'unknown',
            uptimeSeconds: 0,
            dbConnected: false,
            dbLatencyMs: 0,
            cacheHitRatio: 0,
          });
        }
      }
    };

    fetchHealth();
    const interval = setInterval(fetchHealth, 30000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const navItems = [
    {
      name: 'Genel Bakış',
      href: '/',
      icon: LayoutDashboard,
      active: pathname === '/',
    },
    {
      name: 'Yedekleme İşleri',
      href: '/jobs',
      icon: Layers,
      active: pathname.startsWith('/jobs'),
    },
    {
      name: 'Korunan Sunucular',
      href: '/workloads',
      icon: Server,
      active: pathname.startsWith('/workloads'),
    },
    {
      name: 'Depolama Alanları',
      href: '/repositories',
      icon: Database,
      active: pathname.startsWith('/repositories'),
    },
    {
      name: 'Wallboard TV',
      href: '/wallboard',
      icon: Tv,
      active: pathname.startsWith('/wallboard'),
      badge: 'NOC',
    },
    {
      name: 'Ayarlar & Sistem',
      href: '/settings',
      icon: Settings,
      active: pathname.startsWith('/settings'),
    },
  ];

  const renderHealthIndicator = () => {
    if (!health) {
      return (
        <div className="flex items-center space-x-2 text-xs text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-muted animate-pulse" />
          <span>Bağlantı kontrol ediliyor...</span>
        </div>
      );
    }

    if (health.status === 'UP') {
      return (
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 text-emerald-600 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Veeam DB Bağlı</span>
          </div>
          <span className="text-muted-foreground">{health.dbLatencyMs} ms</span>
        </div>
      );
    }

    if (health.status === 'DEGRADED') {
      return (
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 text-amber-600 dark:text-amber-400 font-medium">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Fallback Modu</span>
          </div>
          <span className="text-muted-foreground">{health.dbLatencyMs} ms</span>
        </div>
      );
    }

    return (
      <div className="flex items-center space-x-2 text-xs text-rose-600 dark:text-rose-400 font-medium">
        <XCircle className="h-3.5 w-3.5" />
        <span>DB Bağlantı Kesildi</span>
      </div>
    );
  };

  const content = (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand / Logo */}
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center space-x-3 transition-opacity hover:opacity-90"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-md font-bold text-lg">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-tight text-foreground">
                VEEAM MONITOR
              </span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                v12 Backup & Rep
              </span>
            </div>
          </Link>
          {onClose && (
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Menüyü Kapat"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <div className="p-3 space-y-1">
          <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
            Ana Menü
          </div>
          <nav className="space-y-1" aria-label="Sol Navigasyon">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={cn(
                    'flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-all group',
                    item.active
                      ? 'bg-primary text-primary-foreground shadow-sm font-semibold'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  <div className="flex items-center space-x-3">
                    <Icon
                      className={cn(
                        'h-4 w-4 transition-transform group-hover:scale-110',
                        item.active ? 'text-primary-foreground' : 'text-muted-foreground group-hover:text-foreground'
                      )}
                    />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 text-[10px] font-bold uppercase',
                        item.active
                          ? 'bg-primary-foreground/20 text-primary-foreground'
                          : 'bg-primary/10 text-primary'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Footer / System Health Card */}
      <div className="p-4 border-t border-border bg-muted/20 space-y-3">
        <div className="rounded-md border border-border/80 bg-card p-3 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Sistem Durumu</span>
            <Activity className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          {renderHealthIndicator()}
        </div>

        <div className="flex items-center justify-between px-1 text-[10px] text-muted-foreground">
          <span>Sürüm 1.0.0</span>
          <span>PostgreSQL 15</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop static sidebar */}
      <aside className="hidden lg:flex w-64 flex-col fixed inset-y-0 z-30 border-r border-border bg-card">
        {content}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 h-full bg-card border-r border-border shadow-2xl animate-in slide-in-from-left">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
