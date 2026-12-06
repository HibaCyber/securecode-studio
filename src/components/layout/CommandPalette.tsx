import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Code2,
  FileBarChart2,
  History,
  Home,
  Scale,
  Search,
  Shield,
  ShieldAlert,
  Swords,
} from 'lucide-react';
import { Dialog, DialogContent } from '@/src/components/ui/dialog';
import { useMode } from '@/src/context/ModeContext';
import { DEFAULT_PYTHON_FINDINGS, SAMPLE_PROJECTS } from '@/src/data/mockData';

const ROUTE_ITEMS = [
  { label: 'Home', sub: 'Workspace overview', path: '/', icon: Home },
  { label: 'Scan Code', sub: 'Static vulnerability analyzer', path: '/scan', icon: Shield },
  { label: 'Vulnerabilities', sub: 'Aggregated findings table', path: '/vulnerabilities', icon: ShieldAlert },
  { label: 'Rules', sub: 'Security policy ruleset', path: '/rules', icon: Scale },
  { label: 'Reports', sub: 'Security score & export', path: '/reports', icon: FileBarChart2 },
  { label: 'History', sub: 'Scans, generations & archive', path: '/history', icon: History },
  { label: 'Learn (OWASP)', sub: 'OWASP Top 10 & CWE guides', path: '/learn', icon: BookOpen },
];

export function CommandPalette() {
  const { commandOpen, setCommandOpen, setSelectedSampleId, setDraftCode, mode, toggleMode } =
    useMode();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const q = query.trim().toLowerCase();

  const filteredRoutes = useMemo(
    () =>
      ROUTE_ITEMS.filter(
        (r) => !q || r.label.toLowerCase().includes(q) || r.sub.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredSamples = useMemo(
    () =>
      SAMPLE_PROJECTS.filter(
        (s) =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.filename.toLowerCase().includes(q) ||
          s.language.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredFindings = useMemo(
    () =>
      DEFAULT_PYTHON_FINDINGS.filter(
        (f) =>
          !q ||
          f.cweId.toLowerCase().includes(q) ||
          f.title.toLowerCase().includes(q) ||
          f.severity.toLowerCase().includes(q)
      ),
    [q]
  );

  const go = (path: string) => {
    setCommandOpen(false);
    setQuery('');
    navigate(path);
  };

  return (
    <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
      <DialogContent className="max-w-lg p-0 overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 text-[#71717a]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, sample projects, CWE IDs, or actions..."
            className="w-full bg-transparent text-sm text-white placeholder-[#71717a] focus:outline-none"
          />
          <kbd className="rounded border border-[var(--border-subtle)] bg-[#121215] px-1.5 py-0.5 font-mono text-[10px] text-[#71717a]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2 space-y-3">
          <div>
            <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[#71717a]">
              Quick Actions
            </div>
            <button
              onClick={() => {
                toggleMode();
                setCommandOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs text-[#e4e4e7] hover:bg-white/[0.06] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {mode === 'defensive' ? (
                  <Swords className="h-3.5 w-3.5 text-red-400" />
                ) : (
                  <Shield className="h-3.5 w-3.5 text-blue-400" />
                )}
                <span>
                  Switch to {mode === 'defensive' ? 'Offensive' : 'Defensive'} Mode
                </span>
              </span>
              <span className="text-[11px] text-[#71717a]">Theme & Analysis</span>
            </button>
          </div>

          {filteredRoutes.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[#71717a]">
                Navigation
              </div>
              {filteredRoutes.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    onClick={() => go(item.path)}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs text-[#e4e4e7] hover:bg-white/[0.06] cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>{item.label}</span>
                    </span>
                    <span className="text-[11px] text-[#71717a]">{item.sub}</span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredSamples.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[#71717a]">
                Sample Projects
              </div>
              {filteredSamples.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setDraftCode(null);
                    setSelectedSampleId(s.id);
                    go('/scan');
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs text-[#e4e4e7] hover:bg-white/[0.06] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Code2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>{s.title}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#71717a]">
                    {s.filename} · {s.language}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredFindings.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[#71717a]">
                Sample CWE Findings
              </div>
              {filteredFindings.map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    setDraftCode(null);
                    setSelectedSampleId('sample-python-sqli');
                    go('/scan');
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs text-[#e4e4e7] hover:bg-white/[0.06] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 truncate pr-2">
                    <span className="font-mono text-[11px] text-[var(--accent)]">{f.cweId}</span>
                    <span className="truncate">{f.title}</span>
                  </span>
                  <span className="text-[11px] text-[#71717a] shrink-0">{f.severity}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
