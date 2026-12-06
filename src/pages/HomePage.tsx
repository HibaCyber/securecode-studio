import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FileCode,
  FileUp,
  HelpCircle,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { useMode } from '@/src/context/ModeContext';
import { inferLanguageFromCode } from '@/src/lib/staticAnalyzer';

export function HomePage() {
  const navigate = useNavigate();
  const {
    mode,
    scansLeft,
    quotaBannerDismissed,
    dismissQuotaBanner,
    setDraftCode,
    setDraftLanguage,
  } = useMode();

  const [codeInput, setCodeInput] = useState('');
  const [attachedFileName, setAttachedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setCodeInput(content.slice(0, 20000));
      setAttachedFileName(file.name);
    };
    reader.readAsText(file);
  };

  const handleScanSubmit = () => {
    if (codeInput.trim()) {
      setDraftCode(codeInput);
      setDraftLanguage(inferLanguageFromCode(codeInput, attachedFileName ?? ''));
    } else {
      setDraftCode(null);
    }
    navigate('/scan');
  };

  return (
    <div className="flex min-h-[calc(100vh-160px)] items-center justify-center py-6">
      <section className="w-full max-w-[740px] text-center">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--primary-border)] bg-[var(--primary-soft)] text-[var(--accent)] shadow-[0_0_28px_-6px_var(--glow)]">
          {mode === 'defensive' ? (
            <Shield className="h-5 w-5" />
          ) : (
            <Swords className="h-5 w-5" />
          )}
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white [text-wrap:balance]">
          {mode === 'defensive'
            ? 'What code are you securing today?'
            : 'Think like an attacker. Harden first.'}
        </h1>

        <p className="mx-auto mt-2.5 max-w-xl text-sm text-[#a1a1aa] [text-wrap:balance]">
          {mode === 'defensive'
            ? 'Paste source code or upload a file to uncover CWE vulnerabilities and apply verified fixes.'
            : 'Paste source code or upload a file to examine attack paths, exploitability ratings, and safe proof-of-concept ideas.'}
        </p>

        {/* Dismissible Quota Banner */}
        {!quotaBannerDismissed && (
          <div className="mx-auto mt-6 flex max-w-[660px] items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[#16181f]/90 px-4 py-2 text-xs text-[#d4d4d8]">
            <div className="flex items-center gap-2">
              <span>
                You have <span className="font-semibold text-white tabular-nums">{scansLeft}</span>{' '}
                {scansLeft === 1 ? 'scan' : 'scans'} left today · Resets at midnight
              </span>
              <span
                title="Free daily static analysis quota in Stage 1 workspace"
                className="text-[#71717a] hover:text-[#a1a1aa]"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </span>
            </div>
            <button
              type="button"
              onClick={dismissQuotaBanner}
              aria-label="Dismiss scan limit notice"
              className="rounded p-0.5 text-[#71717a] hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Focused Cyber Code Prompt Area */}
        <div className="mt-3.5 rounded-xl border border-[var(--border-strong)] bg-[#14161d] text-left shadow-[0_18px_50px_-20px_rgba(0,0,0,0.85),0_0_28px_-14px_var(--glow)] transition-all focus-within:border-[var(--primary-border)]">
          <div className="p-4 pb-2">
            {attachedFileName && (
              <div className="mb-2 inline-flex items-center gap-1.5 rounded border border-[var(--primary-border)] bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-mono text-[var(--accent)]">
                <FileCode className="h-3 w-3" />
                <span>{attachedFileName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAttachedFileName(null);
                    setCodeInput('');
                  }}
                  className="hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            <textarea
              rows={5}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  handleScanSubmit();
                }
              }}
              placeholder="Paste Python, JavaScript, Java, or C code here to scan for vulnerabilities..."
              className="w-full resize-none bg-transparent font-mono text-[13px] leading-relaxed text-[#f4f4f7] placeholder-[#6b7280] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[#111319]/80 px-4 py-2.5 rounded-b-xl">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".py,.js,.ts,.java,.c,.h,.txt"
                onChange={handleFileAttach}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileUp className="h-3.5 w-3.5 text-[#a1a1aa]" />
                Upload file
              </Button>
            </div>

            <Button type="button" size="sm" onClick={handleScanSubmit}>
              <Shield className="h-3.5 w-3.5" />
              {codeInput.trim() ? 'Scan Pasted Code' : 'Open Scanner'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
