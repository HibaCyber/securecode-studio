import { useLocation } from 'react-router-dom';
import { AlertTriangle, Menu, Shield, Swords } from 'lucide-react';
import { useMode } from '@/src/context/ModeContext';
import { cn } from '@/src/lib/utils';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Home',
  '/scan': 'Scan Workspace',
  '/vulnerabilities': 'Vulnerabilities',
  '/rules': 'Security Policy Rules',
  '/reports': 'Reports & Scorecards',
  '/history': 'History & Archive',
  '/learn': 'Learn OWASP Top 10',
  '/login': 'Account Access',
};

export function TopNavbar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { mode, setMode } = useMode();
  const { pathname } = useLocation();
  const pageTitle = ROUTE_TITLES[pathname] ?? 'SecureCode Studio';

  return (
    <div className="shrink-0">
      {/* Top Navbar */}
      <header className="flex h-13 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[#131317]/95 px-4 lg:px-6 backdrop-blur-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobile}
            aria-label="Open navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[#a1a1aa] hover:bg-white/[0.06] hover:text-white lg:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2 text-xs text-[#71717a] min-w-0">
            <span className="hidden sm:inline font-medium text-[#a1a1aa] whitespace-nowrap">
              SecureCode Studio
            </span>
            <span className="hidden sm:inline text-[#52525b]">/</span>
            <span className="font-medium text-white truncate">{pageTitle}</span>
          </div>
        </div>

        {/* Big Mode Toggle: Defensive | Offensive */}
        <div
          role="group"
          aria-label="Analysis mode switch"
          className="flex items-center rounded-lg border border-[var(--border-strong)] bg-[#0e0e11] p-1 shadow-inner shrink-0"
        >
          <button
            type="button"
            onClick={() => setMode('defensive')}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer',
              mode === 'defensive'
                ? 'bg-blue-600 text-white shadow-[0_0_18px_rgba(59,130,246,0.45)]'
                : 'text-[#a1a1aa] hover:text-white'
            )}
          >
            <Shield className="h-3.5 w-3.5" />
            Defensive
          </button>
          <button
            type="button"
            onClick={() => setMode('offensive')}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer',
              mode === 'offensive'
                ? 'bg-red-600 text-white shadow-[0_0_18px_rgba(239,68,68,0.45)]'
                : 'text-[#a1a1aa] hover:text-white'
            )}
          >
            <Swords className="h-3.5 w-3.5" />
            Offensive
          </button>
        </div>
      </header>

      {/* Mode Banner directly under Navbar */}
      <div
        className="flex items-center justify-center gap-2 border-b px-4 py-1.5 text-xs font-medium"
        style={{
          backgroundColor: 'var(--banner-bg)',
          borderColor: 'var(--banner-border)',
          color: 'var(--banner-text)',
        }}
      >
        {mode === 'defensive' ? (
          <>
            <Shield className="h-3.5 w-3.5 shrink-0" />
            <span>Find it. Fix it. Ship it safely.</span>
          </>
        ) : (
          <>
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Think like an attacker. For authorized testing of your own code only.</span>
          </>
        )}
      </div>
    </div>
  );
}
