import type { Severity, SeverityCounts } from '@/api/types';

export const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low', 'info'];

export const severityLabel: Record<Severity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  info: 'Info',
};

export function asSeverity(value: string | null | undefined): Severity {
  const v = (value ?? '').toLowerCase();
  return (SEVERITIES as string[]).includes(v) ? (v as Severity) : 'info';
}

export function severityRank(value: string): number {
  return SEVERITIES.indexOf(asSeverity(value));
}

export function totalOf(counts: SeverityCounts | undefined): number {
  if (!counts) return 0;
  return SEVERITIES.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
}

export function mergeCounts(list: (SeverityCounts | undefined)[]): Record<Severity, number> {
  const out: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const counts of list) {
    if (!counts) continue;
    for (const s of SEVERITIES) out[s] += counts[s] ?? 0;
  }
  return out;
}

export function highestSeverity(counts: SeverityCounts | undefined): Severity | null {
  if (!counts) return null;
  return SEVERITIES.find((s) => (counts[s] ?? 0) > 0) ?? null;
}
