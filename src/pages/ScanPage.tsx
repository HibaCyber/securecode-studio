import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  ExternalLink,
  FileUp,
  Pencil,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  Swords,
  Wrench,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { CodeSyntaxLine } from '@/src/components/ui/CodeSyntaxLine';
import { SeverityBadge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import { useMode } from '@/src/context/ModeContext';
import { SAMPLE_PROJECTS } from '@/src/data/mockData';
import { analyzeCodeStatically, inferLanguageFromCode } from '@/src/lib/staticAnalyzer';
import { calculateSecurityScore, cn, getScoreLabel, SEVERITY_PENALTY } from '@/src/lib/utils';
import type { CodeLanguage, Finding, Severity } from '@/src/types/security';

const SCAN_STAGES = ['Parsing', 'Detecting', 'Scoring'] as const;

const LINE_GUTTER_COLORS: Record<Severity, string> = {
  Critical: 'bg-red-500',
  High: 'bg-orange-500',
  Medium: 'bg-amber-400',
  Low: 'bg-sky-400',
};

const LINE_BG_COLORS: Record<Severity, string> = {
  Critical: 'bg-red-500/[0.11]',
  High: 'bg-orange-500/[0.09]',
  Medium: 'bg-amber-400/[0.08]',
  Low: 'bg-sky-400/[0.08]',
};

export function ScanPage() {
  const {
    mode,
    setMode,
    selectedSampleId,
    setSelectedSampleId,
    draftCode,
    setDraftCode,
    draftLanguage,
    completeChecklistItem,
    decrementScansLeft,
  } = useMode();

  const activeSample = useMemo(
    () => SAMPLE_PROJECTS.find((s) => s.id === selectedSampleId) ?? SAMPLE_PROJECTS[0],
    [selectedSampleId]
  );

  const [code, setCode] = useState<string>(() => draftCode ?? activeSample.code);
  const [language, setLanguage] = useState<CodeLanguage>(() =>
    draftCode ? draftLanguage : activeSample.language
  );
  const [filename, setFilename] = useState<string>(() =>
    draftCode ? 'pasted_code' : activeSample.filename
  );
  const [findings, setFindings] = useState<Finding[]>(() =>
    draftCode ? analyzeCodeStatically(draftCode, draftLanguage).findings : activeSample.findings
  );

  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(() => {
    if (draftCode) {
      return analyzeCodeStatically(draftCode, draftLanguage).findings[0]?.id ?? null;
    }
    return activeSample.findings[0]?.id ?? null;
  });
  const [showDiff, setShowDiff] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanStageIndex, setScanStageIndex] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const triggerAnimatedScan = (targetCode: string, targetFilename: string, explicitLang?: CodeLanguage) => {
    setIsScanning(true);
    setScanStageIndex(0);
    setIsEditing(false);
    completeChecklistItem('chk-scan');
    decrementScansLeft();

    setTimeout(() => setScanStageIndex(1), 350);
    setTimeout(() => setScanStageIndex(2), 750);
    setTimeout(() => {
      const result = analyzeCodeStatically(targetCode, explicitLang, targetFilename);
      setLanguage(result.language);
      setFindings(result.findings);
      setSelectedFindingId(result.findings[0]?.id ?? null);
      setIsScanning(false);
      setShowDiff(false);
    }, 1150);
  };

  // Sync when navigating from Home sample projects, Recents, or pasted Home code
  useEffect(() => {
    if (draftCode !== null) {
      const inferred = inferLanguageFromCode(draftCode, '');
      setCode(draftCode);
      setLanguage(inferred);
      setFilename('pasted_code');
      triggerAnimatedScan(draftCode, 'pasted_code', inferred);
    } else {
      setCode(activeSample.code);
      setLanguage(activeSample.language);
      setFilename(activeSample.filename);
      setFindings(activeSample.findings);
      setSelectedFindingId(activeSample.findings[0]?.id ?? null);
      setShowDiff(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSample, draftCode, draftLanguage]);

  const selectedFinding = useMemo(
    () => findings.find((f) => f.id === selectedFindingId) ?? findings[0] ?? null,
    [findings, selectedFindingId]
  );

  const score = useMemo(() => calculateSecurityScore(findings), [findings]);
  const scoreMeta = useMemo(() => getScoreLabel(score), [score]);

  const openFindingsCount = findings.filter((f) => f.status === 'Open').length;
  const fixedFindingsCount = findings.filter((f) => f.status === 'Fixed').length;

  const gaugeColor =
    score >= 85 ? '#10b981' : mode === 'defensive' ? '#3b82f6' : '#ef4444';

  const gaugeData = [
    { name: 'Score', value: score },
    { name: 'Remaining', value: Math.max(0, 100 - score) },
  ];

  const loadSample = (sampleId: string) => {
    setDraftCode(null);
    setSelectedSampleId(sampleId);
    setIsEditing(false);
    setUploadError(null);
  };

  const runScan = () => {
    if (!code.trim()) {
      setUploadError('Please paste or upload some source code to scan.');
      return;
    }
    setUploadError(null);
    const inferred = inferLanguageFromCode(code, filename === 'pasted_code' ? '' : filename);
    triggerAnimatedScan(code, filename, inferred);
  };

  const handleClearAndPaste = () => {
    setCode('');
    setFilename('pasted_code');
    setFindings([]);
    setSelectedFindingId(null);
    setShowDiff(false);
    setUploadError(null);
    setIsEditing(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024) {
      setUploadError('File exceeds the 20 KB static analysis limit.');
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setCode(content);
      setFilename(file.name);
      const inferred = inferLanguageFromCode(content, file.name);
      triggerAnimatedScan(content, file.name, inferred);
    };
    reader.readAsText(file);
  };

  const handleApplyFix = (finding: Finding) => {
    if (finding.status === 'Fixed') return;
    if (code.includes(finding.vulnerableSnippet)) {
      setCode((prev) => prev.replace(finding.vulnerableSnippet, finding.fixedSnippet));
    }
    setFindings((prev) =>
      prev.map((f) => (f.id === finding.id ? { ...f, status: 'Fixed' } : f))
    );
    setShowDiff(false);
  };

  const handleResetSample = () => {
    setDraftCode(null);
    setCode(activeSample.code);
    setLanguage(activeSample.language);
    setFilename(activeSample.filename);
    setFindings(activeSample.findings);
    setSelectedFindingId(activeSample.findings[0]?.id ?? null);
    setShowDiff(false);
    setIsEditing(false);
    setUploadError(null);
  };

  const lines = code.split('\n');
  const findingByLine = useMemo(() => {
    const map = new Map<number, Finding>();
    findings.forEach((f) => {
      if (f.status === 'Open') {
        map.set(f.line, f);
      }
    });
    return map;
  }, [findings]);

  return (
    <div className="space-y-5 pb-14">
      {/* Permanent Offensive Mode Legal/Ethics Notice */}
      {mode === 'offensive' && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span>For education and authorized testing of your own code only.</span>
          </div>
          <button
            type="button"
            onClick={() => setMode('defensive')}
            className="text-xs font-medium text-red-300 underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Switch to Defensive
          </button>
        </div>
      )}

      {/* Top Scan Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[#19191e]/95 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Code2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>{filename}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#71717a]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {SAMPLE_PROJECTS.map((s) => (
                <DropdownMenuItem key={s.id} onSelect={() => loadSample(s.id)}>
                  <span className="font-mono text-xs">{s.filename}</span>
                  <span className="ml-auto text-[11px] text-[#71717a]">{s.language}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[#1b1b20] px-3 text-xs font-medium text-[#ededf0] hover:bg-[#23232a]">
            <FileUp className="h-3.5 w-3.5 text-[#a1a1aa]" />
            <span>Upload file</span>
            <input
              type="file"
              accept=".py,.js,.ts,.java,.c,.h,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          <Button
            variant={isEditing ? 'soft' : 'outline'}
            size="sm"
            onClick={() => setIsEditing((v) => !v)}
          >
            <Pencil className="h-3.5 w-3.5" />
            {isEditing ? 'Inspect Lines' : 'Paste / Edit Code'}
          </Button>

          <Button variant="ghost" size="sm" onClick={handleClearAndPaste}>
            Clear &amp; Paste
          </Button>

          <Button variant="ghost" size="sm" onClick={handleResetSample}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" onClick={runScan} disabled={isScanning}>
            <Play className="h-3.5 w-3.5" />
            {isScanning ? 'Scanning...' : 'Scan Code'}
          </Button>
        </div>
      </div>

      {uploadError && (
        <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-2 text-xs text-red-300">
          {uploadError}
        </div>
      )}

      {/* Scanning Progress Bar: Parsing -> Detecting -> Scoring */}
      {isScanning && (
        <div className="rounded-xl border border-[var(--primary-border)] bg-[var(--primary-soft)] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-medium text-white">
              <span>Running static analysis...</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              {SCAN_STAGES.map((stage, idx) => (
                <span key={stage} className="flex items-center gap-2">
                  <span
                    className={cn(
                      idx <= scanStageIndex ? 'text-[var(--accent)] font-semibold' : 'text-[#71717a]'
                    )}
                  >
                    {stage}
                  </span>
                  {idx < SCAN_STAGES.length - 1 && <span className="text-[#52525b]">→</span>}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Editor (left) + Score & Findings (right) */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Left Column: Line-Numbered Code Editor with Gutter Markers */}
        <div className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-[#111115] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#16161b] px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 font-mono text-[#d4d4d8]">
              <span>{filename}</span>
              <span className="text-[#52525b]">·</span>
              <span className="text-[var(--accent)]">{language}</span>
              <span className="text-[#52525b]">·</span>
              <span className="text-[#71717a] tabular-nums">{lines.length} lines</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#71717a]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Critical
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-orange-500" />
                High
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Medium
              </span>
            </div>
          </div>

          {isEditing ? (
            <div className="p-3 space-y-2.5">
              <textarea
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Paste your Python, JavaScript, Java, or C code here, then click Scan Code..."
                spellCheck={false}
                rows={22}
                className="w-full resize-y rounded-lg border border-[var(--border-subtle)] bg-[#0c0d11] p-3.5 font-mono text-[12.5px] leading-[1.65] text-[#e4e4e7] placeholder-[#52525b] focus:border-[var(--primary-border)] focus:outline-none"
              />
              <div className="flex items-center justify-between text-[11px] text-[#71717a]">
                <span>Static scan checks SQLi, XSS, Command Injection, Secrets, Weak Crypto, Buffer Overflows, and more.</span>
                <Button size="sm" onClick={runScan} disabled={isScanning}>
                  <Play className="h-3.5 w-3.5" />
                  Scan This Code
                </Button>
              </div>
            </div>
          ) : (
            <div className="max-h-[640px] overflow-auto py-2 font-mono text-[12.5px] leading-[1.65]">
              {lines.map((lineText, idx) => {
                const lineNum = idx + 1;
                const finding = findingByLine.get(lineNum);
                const isSelected = finding && selectedFinding?.id === finding.id;

                return (
                  <div
                    key={lineNum}
                    onClick={() => {
                      if (finding) {
                        setSelectedFindingId(finding.id);
                        setShowDiff(false);
                      }
                    }}
                    className={cn(
                      'group flex items-start px-3 transition-colors',
                      finding ? 'cursor-pointer hover:bg-white/[0.04]' : '',
                      finding ? LINE_BG_COLORS[finding.severity] : '',
                      isSelected ? 'ring-1 ring-inset ring-[var(--primary-border)]' : ''
                    )}
                  >
                    {/* Gutter Marker */}
                    <div className="flex w-12 shrink-0 select-none items-center justify-end gap-1.5 pr-3 text-[#52525b] tabular-nums">
                      {finding ? (
                        <span
                          title={`${finding.severity}: ${finding.cweId}`}
                          className={cn(
                            'h-2 w-2 rounded-full shrink-0',
                            LINE_GUTTER_COLORS[finding.severity]
                          )}
                        />
                      ) : (
                        <span className="w-2 shrink-0" />
                      )}
                      <span className={finding ? 'text-[#d4d4d8] font-medium' : ''}>{lineNum}</span>
                    </div>

                    {/* Code Line */}
                    <pre className="flex-1 whitespace-pre overflow-x-visible">
                      <CodeSyntaxLine line={lineText} />
                    </pre>

                    {/* Inline CWE tag on vulnerable line */}
                    {finding && (
                      <span className="ml-3 shrink-0 self-center rounded border border-[var(--border-subtle)] bg-[#19191f] px-1.5 py-0.5 text-[10px] text-[#a1a1aa]">
                        {finding.cweId}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Score Gauge + Findings List + Mode-Adaptive Detail Card */}
        <div className="lg:col-span-5 space-y-4">
          {/* Security Score Ring Card */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[#19191e]/95 p-4">
            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gaugeData}
                      dataKey="value"
                      innerRadius={26}
                      outerRadius={36}
                      startAngle={90}
                      endAngle={-270}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      <Cell fill={gaugeColor} />
                      <Cell fill="rgba(255,255,255,0.08)" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-lg font-bold text-white tabular-nums">
                    {score}
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#a1a1aa]">Security Score</div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="font-display text-base font-semibold text-white">
                    {scoreMeta.label}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#71717a] tabular-nums">
                  {openFindingsCount} open · {fixedFindingsCount} fixed · Max 100
                </p>
              </div>
            </div>

            <div className="hidden sm:block text-right text-[11px] text-[#71717a] font-mono tabular-nums space-y-0.5">
              <div>Crit −{SEVERITY_PENALTY.Critical}</div>
              <div>High −{SEVERITY_PENALTY.High}</div>
              <div>Med −{SEVERITY_PENALTY.Medium} · Low −{SEVERITY_PENALTY.Low}</div>
            </div>
          </div>

          {/* Findings List (with Skeleton while scanning) */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[#19191e]/95 overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
              <span className="text-xs font-semibold text-white">
                Findings ({findings.length})
              </span>
              <span className="text-[11px] text-[#71717a]">Click a finding to inspect</span>
            </div>

            {isScanning ? (
              <div className="space-y-2.5 p-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-14 animate-pulse rounded-lg border border-white/[0.04] bg-white/[0.03]"
                  />
                ))}
              </div>
            ) : findings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                <p className="mt-2 text-sm font-medium text-white">No vulnerabilities detected</p>
                <p className="mt-1 text-xs text-[#a1a1aa]">
                  Your snippet passed static checks cleanly.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] max-h-[260px] overflow-y-auto">
                {findings.map((f) => {
                  const active = selectedFinding?.id === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setSelectedFindingId(f.id);
                        setShowDiff(false);
                      }}
                      className={cn(
                        'flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer',
                        active ? 'bg-[var(--primary-soft)]' : 'hover:bg-white/[0.03]'
                      )}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-[11px] font-mono text-[#a1a1aa] tabular-nums">
                          <span>Line {f.line}</span>
                          <span>·</span>
                          <span className="text-[var(--accent)]">{f.cweId}</span>
                          {f.status === 'Fixed' && (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-sans font-medium">
                              <Check className="h-3 w-3" />
                              Fixed
                            </span>
                          )}
                        </div>
                        <div
                          className={cn(
                            'truncate text-xs font-medium',
                            f.status === 'Fixed' ? 'text-[#71717a] line-through' : 'text-white'
                          )}
                        >
                          {f.title}
                        </div>
                      </div>
                      <SeverityBadge severity={f.status === 'Fixed' ? 'Clean' : f.severity} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mode-Adaptive Finding Detail Card */}
          {!isScanning && selectedFinding && (
            <div className="rounded-xl border border-[var(--primary-border)] bg-[#19191f] p-4 shadow-[0_0_24px_-12px_var(--glow)] space-y-4">
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#a1a1aa]">
                    <span className="text-[var(--accent)] font-semibold">
                      {selectedFinding.cweId}
                    </span>
                    <span>·</span>
                    <span>Line {selectedFinding.line}</span>
                    <span>·</span>
                    <span className="font-sans">{selectedFinding.owaspCategory}</span>
                  </div>
                  <h3 className="mt-1 font-display text-sm font-semibold text-white">
                    {selectedFinding.title}
                  </h3>
                </div>
                <SeverityBadge
                  severity={selectedFinding.status === 'Fixed' ? 'Clean' : selectedFinding.severity}
                />
              </div>

              {mode === 'defensive' ? (
                /* DEFENSIVE MODE CARD */
                <div className="space-y-3.5 text-xs leading-relaxed">
                  <div>
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-blue-300">
                      <Shield className="h-3.5 w-3.5" />
                      <span>Why this is vulnerable</span>
                    </div>
                    <p className="text-[#d4d4d8]">{selectedFinding.defensiveExplanation}</p>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-white">
                      <Wrench className="h-3.5 w-3.5 text-blue-400" />
                      <span>Recommended Fix</span>
                    </div>
                    <p className="text-[#a1a1aa]">{selectedFinding.fixGuidance}</p>
                  </div>

                  {/* Before / After Diff View */}
                  {showDiff && (
                    <div className="rounded-lg border border-[var(--border-strong)] bg-[#101014] overflow-hidden font-mono text-[11px]">
                      <div className="border-b border-[var(--border-subtle)] bg-[#17171d] px-3 py-1.5 text-[10px] font-sans font-medium uppercase tracking-wider text-[#a1a1aa]">
                        Before / After Remediation Diff
                      </div>
                      <div className="p-3 space-y-2 overflow-x-auto">
                        <div className="rounded bg-red-500/10 border border-red-500/20 px-2.5 py-1.5 text-red-300 whitespace-pre">
                          {selectedFinding.vulnerableSnippet
                            .split('\n')
                            .map((l) => `- ${l}`)
                            .join('\n')}
                        </div>
                        <div className="rounded bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 text-emerald-300 whitespace-pre">
                          {selectedFinding.fixedSnippet
                            .split('\n')
                            .map((l) => `+ ${l}`)
                            .join('\n')}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Defensive Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowDiff((v) => !v)}
                      >
                        {showDiff ? 'Hide diff' : 'Show fix'}
                      </Button>

                      <Button
                        size="sm"
                        disabled={selectedFinding.status === 'Fixed'}
                        onClick={() => handleApplyFix(selectedFinding)}
                      >
                        {selectedFinding.status === 'Fixed' ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Applied
                          </>
                        ) : (
                          'Apply fix'
                        )}
                      </Button>
                    </div>

                    <Link
                      to={selectedFinding.owaspUrl}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 hover:underline"
                    >
                      <span>Learn why</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ) : (
                /* OFFENSIVE MODE CARD */
                <div className="space-y-3.5 text-xs leading-relaxed">
                  <div>
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-red-300">
                      <Swords className="h-3.5 w-3.5" />
                      <span>Attack Goal</span>
                    </div>
                    <p className="text-[#e4e4e7]">{selectedFinding.attackGoal}</p>
                  </div>

                  <div>
                    <div className="mb-1.5 font-semibold text-white">
                      Step-by-Step Attack Path
                    </div>
                    <ol className="space-y-1.5 text-[#d4d4d8]">
                      {selectedFinding.attackPath.map((step, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="font-mono text-red-400 shrink-0">{i + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-[var(--border-subtle)] bg-[#141418] p-2.5">
                    <div>
                      <div className="text-[10px] text-[#71717a]">Exploitability</div>
                      <div className="font-medium text-red-300">
                        {selectedFinding.exploitability}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#71717a]">Likelihood</div>
                      <div className="font-medium text-white">{selectedFinding.likelihood}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#71717a]">MITRE ATT&amp;CK</div>
                      <div className="truncate font-mono text-[11px] text-[#d4d4d8]" title={selectedFinding.mitreAttack}>
                        {selectedFinding.mitreAttack.split(' ')[0]}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 font-semibold text-white">Impact</div>
                    <p className="text-[#a1a1aa]">{selectedFinding.impact}</p>
                  </div>

                  <div>
                    <div className="mb-1 font-semibold text-white">Risk if Left Unfixed</div>
                    <p className="text-[#d4d4d8]">{selectedFinding.riskIfUnfixed}</p>
                  </div>

                  <div className="rounded-lg border border-red-500/25 bg-red-500/[0.06] p-3">
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-red-300">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Safe Proof-of-Concept Idea (Non-Weaponized)</span>
                    </div>
                    <p className="text-[#d4d4d8]">{selectedFinding.safePocIdea}</p>
                  </div>

                  <div className="pt-1 border-t border-[var(--border-subtle)]">
                    <Button
                      className="w-full"
                      size="sm"
                      onClick={() => {
                        setMode('defensive');
                        setShowDiff(true);
                      }}
                    >
                      <Shield className="h-3.5 w-3.5" />
                      Switch to Defensive and fix this
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
