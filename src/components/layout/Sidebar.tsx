import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Archive,
  Bell,
  BookOpen,
  ChevronDown,
  FileBarChart2,
  FileCode2,
  History,
  Home,
  LogIn,
  MoreHorizontal,
  Plus,
  Scale,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import { SettingsModal } from '@/src/components/layout/SettingsModal';
import { useMode } from '@/src/context/ModeContext';
import { NOTIFICATIONS_MOCK, SIDEBAR_RECENTS } from '@/src/data/mockData';
import { cn } from '@/src/lib/utils';

const WORKSPACE_NAV = [
  { label: 'Home', path: '/', icon: Home },
  { label: 'Scan', path: '/scan', icon: Shield },
];

const LIBRARY_NAV = [
  { label: 'Vulnerabilities', path: '/vulnerabilities', icon: ShieldAlert },
  { label: 'Rules', path: '/rules', icon: Scale },
  { label: 'Reports', path: '/reports', icon: FileBarChart2 },
  { label: 'History', path: '/history', icon: History },
  { label: 'Learn (OWASP)', path: '/learn', icon: BookOpen },
];

const WORKSPACES = ['SecureCode Lab', 'Capstone Final Year', 'Personal Sandbox'];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const {
    workspaceName,
    setWorkspaceName,
    setCommandOpen,
    setSelectedSampleId,
    setDraftCode,
  } = useMode();
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleNav = (path: string) => {
    navigate(path);
    onCloseMobile();
  };

  const renderNavLink = (item: { label: string; path: string; icon: React.ComponentType<{ className?: string }> }) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.path === '/'}
        onClick={onCloseMobile}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-all whitespace-nowrap',
            isActive
              ? 'bg-[var(--sidebar-active)] text-white font-medium border border-[var(--primary-border)] shadow-[inset_0_0_12px_-6px_var(--glow)]'
              : 'text-[#a1a1aa] hover:bg-white/[0.04] hover:text-[#f2f2f5] border border-transparent'
          )
        }
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </NavLink>
    );
  };

  const sidebarBody = (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[#d4d4d8]">
      {/* Workspace Header + Notification Bell */}
      <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm font-semibold text-white hover:bg-white/[0.06] transition-colors cursor-pointer truncate max-w-[190px]"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[var(--primary-soft)] text-[var(--accent)] border border-[var(--primary-border)]">
                <Shield className="h-3 w-3" />
              </span>
              <span className="truncate">{workspaceName}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#71717a]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {WORKSPACES.map((ws) => (
              <DropdownMenuItem key={ws} onSelect={() => setWorkspaceName(ws)}>
                <span className={ws === workspaceName ? 'text-white font-medium' : ''}>{ws}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Notifications"
                className="relative flex h-7 w-7 items-center justify-center rounded-md text-[#a1a1aa] hover:bg-white/[0.06] hover:text-white transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 p-2">
              <div className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Workspace Alerts
              </div>
              <DropdownMenuSeparator />
              {NOTIFICATIONS_MOCK.map((n) => (
                <DropdownMenuItem
                  key={n.id}
                  onSelect={() => handleNav('/scan')}
                  className="flex-col items-start gap-0.5 py-2"
                >
                  <span className="text-xs text-[#ededf0]">{n.title}</span>
                  <span className="text-[11px] text-[#71717a]">{n.time}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#a1a1aa] hover:bg-white/[0.06] hover:text-white lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Primary Action Buttons: + Scan, + menu */}
      <div className="flex items-center gap-1.5 px-3.5 pb-3">
        <button
          type="button"
          onClick={() => handleNav('/scan')}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[#16181f] px-2.5 py-1.5 text-xs font-medium text-[#f2f2f5] hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)] transition-all cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
          New Scan
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Quick create"
              className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[#16181f] text-[#d4d4d8] hover:border-white/25 hover:text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => handleNav('/scan')}>New Code Scan</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => handleNav('/rules')}>Add Custom Policy Rule</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Search Bar with Ctrl+K */}
      <div className="px-3.5 pb-2">
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs text-[#a1a1aa] hover:bg-white/[0.05] hover:text-white transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-[#71717a]" />
            <span>Search</span>
          </span>
          <kbd className="rounded border border-[var(--border-subtle)] bg-[#16181f] px-1.5 py-0.5 font-mono text-[10px] text-[#71717a]">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Grouped Navigation + Recents */}
      <div className="flex-1 overflow-y-auto px-2.5 py-1 space-y-5">
        <nav aria-label="Workspace tools" className="space-y-0.5">
          <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#52525b]">
            Workspace
          </div>
          {WORKSPACE_NAV.map(renderNavLink)}
        </nav>

        <nav aria-label="Security library" className="space-y-0.5">
          <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#52525b]">
            Security Library
          </div>
          {LIBRARY_NAV.map(renderNavLink)}
        </nav>

        {/* RECENTS Section */}
        <div>
          <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#52525b]">
            Recents
          </div>
          <div className="space-y-0.5">
            {SIDEBAR_RECENTS.map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => {
                  if (rec.sampleId) {
                    setDraftCode(null);
                    setSelectedSampleId(rec.sampleId);
                  }
                  handleNav(rec.route);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12.5px] text-[#a1a1aa] hover:bg-white/[0.04] hover:text-white transition-colors cursor-pointer"
              >
                <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#71717a]" />
                <span className="truncate">{rec.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Archive & Trash */}
        <div className="space-y-0.5 border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            onClick={() => handleNav('/history?tab=archived')}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] text-[#a1a1aa] hover:bg-white/[0.04] hover:text-white transition-colors cursor-pointer"
          >
            <Archive className="h-4 w-4 shrink-0 text-[#71717a]" />
            <span>Archive</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('/history?tab=trash')}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] text-[#a1a1aa] hover:bg-white/[0.04] hover:text-white transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4 shrink-0 text-[#71717a]" />
            <span>Trash</span>
          </button>
        </div>
      </div>

      {/* Pinned User Footer */}
      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-3.5 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-semibold text-white">
            H
          </div>
          <span className="truncate text-[13px] font-medium text-[#e4e4e7]">Hiba Fatima</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Account options"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#71717a] hover:bg-white/[0.06] hover:text-white cursor-pointer"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => handleNav('/login')}>
                <LogIn className="h-3.5 w-3.5" />
                Login / Signup Preview
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
                <Settings className="h-3.5 w-3.5" />
                Workspace Settings
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            aria-label="Workspace settings"
            onClick={() => setSettingsOpen(true)}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#71717a] hover:bg-white/[0.06] hover:text-white cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      <SettingsModal open={settingsOpen} onOpenChange={setSettingsOpen} />
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full">{sidebarBody}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
