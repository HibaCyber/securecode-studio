import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Finding, Severity } from '@/src/types/security';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const SEVERITY_PENALTY: Record<Severity, number> = {
  Critical: 25,
  High: 15,
  Medium: 8,
  Low: 3,
};

/**
 * Scoring rule:
 * Start at 100. Subtract: Critical 25, High 15, Medium 8, Low 3. Minimum 0.
 */
export function calculateSecurityScore(findings: Finding[]): number {
  const penalty = findings
    .filter((f) => f.status !== 'Fixed' && f.status !== 'Ignored')
    .reduce((acc, f) => acc + SEVERITY_PENALTY[f.severity], 0);
  return Math.max(0, 100 - penalty);
}

export function getScoreLabel(score: number): { label: string; tone: 'good' | 'warn' | 'bad' } {
  if (score >= 85) return { label: 'Strong', tone: 'good' };
  if (score >= 60) return { label: 'Moderate Risk', tone: 'warn' };
  return { label: 'High Risk', tone: 'bad' };
}
