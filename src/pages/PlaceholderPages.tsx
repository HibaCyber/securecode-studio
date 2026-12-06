import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  FileBarChart2,
  History,
  Scale,
  Shield,
  ShieldAlert,
  Swords,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SeverityBadge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Switch } from '@/src/components/ui/switch';
import { useMode } from '@/src/context/ModeContext';
import { DEFAULT_PYTHON_FINDINGS, JUMP_BACK_ITEMS } from '@/src/data/mockData';

function StagePlaceholderShell({
  title,
  description,
  icon: Icon,
  ctaLabel,
  ctaTo,
  children,
}: {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  ctaLabel?: string;
  ctaTo?: string;
  children?: React.ReactNode;
}) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 pb-14">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[#19191e]/95 p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--primary-border)] bg-[var(--primary-soft)] text-[var(--accent)]">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-semibold text-white">{title}</h1>
              <span className="rounded border border-[var(--border-strong)] bg-[#131317] px-2 py-0.5 font-mono text-[10px] text-[#a1a1aa]">
                Stage 1 Preview
              </span>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-[#a1a1aa]">{description}</p>
          </div>
        </div>

        {ctaLabel && ctaTo && (
          <Button size="sm" onClick={() => navigate(ctaTo)}>
            {ctaLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {children}
    </div>
  );
}

export function VulnerabilitiesPlaceholderPage() {
  const navigate = useNavigate();
  const { setSelectedSampleId, setDraftCode } = useMode();

  return (
    <StagePlaceholderShell
      title="Vulnerabilities Detected in Code"
      description="Aggregated findings table across scans with severity, CWE, language, line number, and remediation status."
      icon={ShieldAlert}
      ctaLabel="Open Active Scan"
      ctaTo="/scan"
    >
      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[#19191e]/95">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] bg-[#141418] text-[11px] text-[#71717a]">
            <tr>
              <th className="px-4 py-3 font-medium">Finding</th>
              <th className="px-4 py-3 font-medium">CWE</th>
              <th className="px-4 py-3 font-medium">Severity</th>
              <th className="px-4 py-3 font-medium">File</th>
              <th className="px-4 py-3 font-medium text-right">Line</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {DEFAULT_PYTHON_FINDINGS.map((f) => (
              <tr
                key={f.id}
                onClick={() => {
                  setDraftCode(null);
                  setSelectedSampleId('sample-python-sqli');
                  navigate('/scan');
                }}
                className="cursor-pointer hover:bg-white/[0.03]"
              >
                <td className="px-4 py-3 font-medium text-white">{f.title}</td>
                <td className="px-4 py-3 font-mono text-[var(--accent)]">{f.cweId}</td>
                <td className="px-4 py-3">
                  <SeverityBadge severity={f.severity} />
                </td>
                <td className="px-4 py-3 font-mono text-[#a1a1aa]">auth_login.py</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#a1a1aa]">
                  {f.line}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </StagePlaceholderShell>
  );
}

export function RulesPlaceholderPage() {
  const [rules, setRules] = useState([
    { id: 'r1', name: 'Parameterized Queries Only', cwe: 'CWE-89', enabled: true },
    { id: 'r2', name: 'No Hardcoded Secrets', cwe: 'CWE-798', enabled: true },
    { id: 'r3', name: 'Strong Password Hashing (Argon2/bcrypt)', cwe: 'CWE-327', enabled: true },
    { id: 'r4', name: 'Output Encoding Against XSS', cwe: 'CWE-79', enabled: true },
    { id: 'r5', name: 'Disable Debug Mode in Production', cwe: 'CWE-489', enabled: true },
  ]);

  return (
    <StagePlaceholderShell
      title="Security Policy Rules"
      description="Policy checks enforced by the static code vulnerability scanner. Toggle rules or add custom checks in Stage 2."
      icon={Scale}
      ctaLabel="Test in Scanner"
      ctaTo="/scan"
    >
      <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[#19191e]/95">
        {rules.map((rule) => (
          <div key={rule.id} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-white">{rule.name}</div>
              <div className="font-mono text-[11px] text-[var(--accent)]">{rule.cwe}</div>
            </div>
            <Switch
              checked={rule.enabled}
              onCheckedChange={(checked) =>
                setRules((prev) =>
                  prev.map((r) => (r.id === rule.id ? { ...r, enabled: checked } : r))
                )
              }
            />
          </div>
        ))}
      </div>
    </StagePlaceholderShell>
  );
}

export function ReportsPlaceholderPage() {
  const { mode } = useMode();
  const barColor = mode === 'defensive' ? '#3b82f6' : '#ef4444';
  const chartData = [
    { severity: 'Critical', count: 1 },
    { severity: 'High', count: 2 },
    { severity: 'Medium', count: 1 },
    { severity: 'Low', count: 1 },
  ];

  return (
    <StagePlaceholderShell
      title="Security Reports & Scorecards"
      description="Before-vs-after security scorecards, Recharts severity breakdown, CWE/OWASP mapping tables, and PDF export."
      icon={FileBarChart2}
      ctaLabel="Inspect Active Scan"
      ctaTo="/scan"
    >
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[#19191e]/95 p-5">
        <div className="mb-4 text-xs font-semibold text-white">
          Sample Issues by Severity (auth_login.py)
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="severity" stroke="#71717a" fontSize={12} tickLine={false} />
              <YAxis stroke="#71717a" fontSize={12} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#131317',
                  borderColor: 'rgba(255,255,255,0.12)',
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Bar dataKey="count" fill={barColor} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </StagePlaceholderShell>
  );
}

export function HistoryPlaceholderPage() {
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') ?? 'scans';
  const navigate = useNavigate();

  return (
    <StagePlaceholderShell
      title={`History (${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)})`}
      description="Searchable, sortable archive of scans and starred findings."
      icon={History}
      ctaLabel="New Scan"
      ctaTo="/scan"
    >
      <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[#19191e]/95">
        {JUMP_BACK_ITEMS.filter((item) => item.type === 'scan').map((item) => (
          <div
            key={item.id}
            onClick={() => navigate('/scan')}
            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.03] cursor-pointer"
          >
            <div>
              <div className="text-sm font-medium text-white">{item.title}</div>
              <div className="text-xs text-[#71717a]">
                {item.language} · {item.date}
              </div>
            </div>
            <SeverityBadge severity={item.topSeverity} />
          </div>
        ))}
      </div>
    </StagePlaceholderShell>
  );
}

export function LearnOwaspPlaceholderPage() {
  const guides = [
    {
      cwe: 'CWE-89',
      owasp: 'A03:2021 — Injection',
      title: 'SQL Injection Prevention',
      summary:
        'Always separate query syntax from user-supplied data using parameterized queries or prepared statements.',
    },
    {
      cwe: 'CWE-798',
      owasp: 'A07:2021 — Identification & Auth Failures',
      title: 'Secrets & Credential Management',
      summary:
        'Never commit API keys or signing secrets to source files. Inject runtime secrets via environment variables or secret vaults.',
    },
    {
      cwe: 'CWE-79',
      owasp: 'A03:2021 — Injection',
      title: 'Cross-Site Scripting (XSS)',
      summary:
        'Contextually encode untrusted data before rendering into HTML templates and enforce strict Content Security Policies.',
    },
    {
      cwe: 'CWE-327',
      owasp: 'A02:2021 — Cryptographic Failures',
      title: 'Password Hashing & Modern Cryptography',
      summary:
        'Replace broken fast digests like MD5/SHA-1 with salted, memory-hard KDFs such as Argon2id, scrypt, or bcrypt.',
    },
    {
      cwe: 'CWE-489',
      owasp: 'A05:2021 — Security Misconfiguration',
      title: 'Hardening Production Configurations',
      summary:
        'Disable debug servers, verbose stack traces, and permissive default flags before deploying applications.',
    },
  ];

  return (
    <StagePlaceholderShell
      title="Learn Security (OWASP Top 10 & CWE)"
      description="Plain-English vulnerability guides linked directly from Defensive finding cards."
      icon={BookOpen}
      ctaLabel="Practice on Sample Scan"
      ctaTo="/scan"
    >
      <div className="grid gap-4 md:grid-cols-2">
        {guides.map((g) => (
          <div
            key={g.cwe}
            className="rounded-xl border border-[var(--border-subtle)] bg-[#19191e]/95 p-4"
          >
            <div className="font-mono text-[11px] text-[var(--accent)]">
              {g.cwe} · {g.owasp}
            </div>
            <h3 className="mt-1 font-display text-sm font-semibold text-white">{g.title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1aa]">{g.summary}</p>
          </div>
        ))}
      </div>
    </StagePlaceholderShell>
  );
}

export function LoginPlaceholderPage() {
  const { mode } = useMode();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-full max-w-sm rounded-xl border border-[var(--primary-border)] bg-[#19191f] p-6 shadow-[0_0_32px_-12px_var(--glow)]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--accent)] border border-[var(--primary-border)]">
            {mode === 'defensive' ? <Shield className="h-4 w-4" /> : <Swords className="h-4 w-4" />}
          </div>
          <div>
            <h1 className="font-display text-base font-semibold text-white">SecureCode Studio</h1>
            <p className="text-[11px] text-[#a1a1aa]">Supabase Auth connects in Stage 2</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="mt-5 space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs text-[#d4d4d8]">Email</label>
            <input
              type="email"
              defaultValue="hiba.fatima@securecode.lab"
              className="w-full rounded-md border border-[var(--border-strong)] bg-[#121215] px-3 py-2 text-sm text-white focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#d4d4d8]">Password</label>
            <input
              type="password"
              defaultValue="••••••••••••"
              className="w-full rounded-md border border-[var(--border-strong)] bg-[#121215] px-3 py-2 text-sm text-white focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <Button type="submit" className="w-full mt-2">
            Continue to Workspace
          </Button>
        </form>
      </div>
    </div>
  );
}
