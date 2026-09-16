'use client';

import * as React from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import {
  RefreshCw,
  Sun,
  Moon,
  Tv,
  Menu,
  Clock,
  Pause,
  Play,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface HeaderProps {
  title?: string;
  subtitle?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onMenuClick?: () => void;
  refreshInterval?: number; // in seconds, 0 for paused
  onIntervalChange?: (seconds: number) => void;
  lastUpdated?: Date | null;
}

export function Header({
  title = 'Genel Bakış',
  subtitle,
  onRefresh,
  isRefreshing = false,
  onMenuClick,
  refreshInterval = 30,
  onIntervalChange,
  lastUpdated,
}: HeaderProps) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState<string>('');
  const [countdown, setCountdown] = React.useState<number>(refreshInterval);

  // Avoid hydration mismatch for theme and live clock
  React.useEffect(() => {
    setMounted(true);
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('tr-TR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Countdown timer for auto-refresh
  React.useEffect(() => {
    if (refreshInterval <= 0) return;
    setCountdown(refreshInterval);

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (onRefresh) onRefresh();
          return refreshInterval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [refreshInterval, onRefresh]);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between border-b border-border bg-card/80 px-4 sm:px-6 backdrop-blur-md">
      {/* Left Title & Mobile Menu Button */}
      <div className="flex items-center space-x-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          aria-label="Menüyü Aç"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div>
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-muted-foreground hidden sm:block">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Right Action Bar */}
      <div className="flex items-center space-x-2 sm:space-x-3">
        {/* Live Clock (Desktop only) */}
        {mounted && currentTime && (
          <div className="hidden xl:flex items-center space-x-1.5 rounded-md border border-border/80 bg-muted/30 px-2.5 py-1 text-xs font-mono text-muted-foreground">
            <Clock className="h-3.5 w-3.5 text-primary" />
            <span>{currentTime}</span>
          </div>
        )}

        {/* Auto-refresh interval selector & countdown */}
        {onIntervalChange && (
          <div className="flex items-center space-x-1 rounded-md border border-border bg-background p-1 text-xs shadow-xs">
            <button
              onClick={() => onIntervalChange(refreshInterval === 0 ? 30 : 0)}
              className={cn(
                'flex items-center space-x-1 rounded px-2 py-1 transition-colors font-medium',
                refreshInterval === 0
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              title={refreshInterval === 0 ? 'Yenilemeyi Başlat' : 'Yenilemeyi Duraklat'}
              aria-label="Oto Yenileme Durumu"
            >
              {refreshInterval === 0 ? (
                <>
                  <Play className="h-3 w-3" />
                  <span className="hidden sm:inline">Duraklatıldı</span>
                </>
              ) : (
                <>
                  <Pause className="h-3 w-3" />
                  <span className="font-mono text-primary font-bold">{countdown}s</span>
                </>
              )}
            </button>

            <div className="h-3.5 w-[1px] bg-border mx-0.5" />

            <div className="flex space-x-0.5">
              {[15, 30, 60].map((sec) => (
                <button
                  key={sec}
                  onClick={() => onIntervalChange(sec)}
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors',
                    refreshInterval === sec
                      ? 'bg-primary text-primary-foreground font-bold'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Manual Refresh Button */}
        {onRefresh && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="h-8 gap-1.5 px-2.5 text-xs font-medium"
            title="Şimdi Yenile"
            aria-label="Şimdi Yenile"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin text-primary')} />
            <span className="hidden md:inline">Yenile</span>
          </Button>
        )}

        {/* Wallboard Link */}
        <Link href="/wallboard" target="_blank" rel="noopener noreferrer">
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 px-2.5 text-xs text-primary border-primary/30 hover:bg-primary/10"
            title="Wallboard NOC TV Modunu Aç"
            aria-label="Wallboard NOC TV Modu"
          >
            <Tv className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline font-semibold">Wallboard</span>
          </Button>
        </Link>

        {/* Dark/Light Theme Toggle */}
        {mounted && (
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            aria-label="Tema Değiştir"
            title={theme === 'dark' ? 'Açık Temaya Geç' : 'Karanlık Temaya Geç'}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </Button>
        )}
      </div>
    </header>
  );
}
