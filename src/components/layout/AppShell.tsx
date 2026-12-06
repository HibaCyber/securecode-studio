import React, { useState } from 'react';
import { CommandPalette } from '@/src/components/layout/CommandPalette';
import { Sidebar } from '@/src/components/layout/Sidebar';
import { TopNavbar } from '@/src/components/layout/TopNavbar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="theme-transition flex h-screen w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <TopNavbar onOpenMobile={() => setMobileOpen(true)} />

        {/* Main Workspace Canvas with Hex grid + subtle mode radial glow + hatched edge rails */}
        <main className="relative flex-1 overflow-y-auto hex-grid-bg">
          {/* Dynamic mode radial gradient at top */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-14 h-[420px] transition-all duration-300"
            style={{ backgroundImage: 'var(--bg-gradient)' }}
          />

          {/* Subtle diagonal hatched left/right rails on wide desktop (Hex aesthetic) */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden xl:block fixed inset-y-0 left-[260px] w-7 border-r border-white/[0.04] hex-hatch-rail"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden xl:block fixed inset-y-0 right-0 w-7 border-l border-white/[0.04] hex-hatch-rail"
          />

          <div className="relative z-10 mx-auto w-full max-w-[1160px] px-4 sm:px-8 lg:px-12 py-8">
            {children}
          </div>
        </main>
      </div>

      <CommandPalette />
    </div>
  );
}
