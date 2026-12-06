import * as React from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import type { Severity } from '@/src/types/security';

const SEVERITY_MAP: Record<
  Severity | 'Clean',
  { classes: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Critical: {
    classes: 'bg-red-500/12 text-red-400 border-red-500/30',
    icon: AlertOctagon,
  },
  High: {
    classes: 'bg-orange-500/12 text-orange-400 border-orange-500/30',
    icon: ShieldAlert,
  },
  Medium: {
    classes: 'bg-amber-500/12 text-amber-300 border-amber-500/30',
    icon: AlertTriangle,
  },
  Low: {
    classes: 'bg-sky-500/12 text-sky-300 border-sky-500/30',
    icon: Info,
  },
  Clean: {
    classes: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/30',
    icon: CheckCircle2,
  },
};

export function SeverityBadge({
  severity,
  className,
}: {
  severity: Severity | 'Clean';
  className?: string;
}) {
  const cfg = SEVERITY_MAP[severity];
  const Icon = cfg.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 tabular-nums',
        cfg.classes,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {severity}
    </span>
  );
}
