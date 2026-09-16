'use client';

import * as React from 'react';
import { Sidebar } from './Sidebar';
import { Header, HeaderProps } from './Header';

export interface AppLayoutProps {
  children: React.ReactNode;
  headerProps?: Partial<HeaderProps>;
}

export function AppLayout({ children, headerProps }: AppLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Sidebar for Desktop & Mobile */}
      <Sidebar
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 lg:pl-64 transition-[padding] duration-200">
        <Header
          {...headerProps}
          onMenuClick={() => setMobileMenuOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
