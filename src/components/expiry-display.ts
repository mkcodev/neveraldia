/**
 * Presentation helpers for expiry state (days box, row meta, screen-reader text,
 * zone summaries). Pure functions over `expiryStatus()` so screens stay consistent.
 */
import { t } from '@/i18n/es';
import type { ExpiryStatus } from '@/lib/expiry';

/** Beyond this many days the screen-reader label gives the date instead of a count. */
const A11Y_DATE_AFTER_DAYS = 14;
/** "This week" window used by alerts and zone summaries (expired included). */
const WEEK_DAYS = 7;

/** "YYYY-MM-DD" → "24 dic". */
export function formatShortDate(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${day} ${t.ui.months[month - 1]}`;
}

/** Number (or "Hoy"/"—") and small unit shown in the days box. */
export function daysBoxContent(status: ExpiryStatus): { value: string; unit: string | null } {
  switch (status.kind) {
    case 'expired':
      return { value: String(status.days), unit: t.ui.days.pastUnit(status.days) };
    case 'today':
      return { value: t.ui.days.today, unit: null };
    case 'none':
      return { value: t.ui.days.none, unit: null };
    default:
      return { value: String(status.days), unit: t.ui.days.unit(status.days) };
  }
}

/** Visible meta line under the product name, e.g. "Caduca pronto · el 24 dic". */
export function expiryMetaLabel(status: ExpiryStatus, expiresAt: string | null): string {
  const date = expiresAt ? formatShortDate(expiresAt) : '';
  switch (status.kind) {
    case 'expired':
      return t.ui.meta.expired(date);
    case 'today':
      return t.ui.meta.today;
    case 'soon':
      return t.ui.meta.soon(date);
    case 'ok':
      return t.ui.meta.ok(date);
    default:
      return t.ui.meta.none;
  }
}

/** Screen-reader label of the days box, e.g. "Caduca en 3 días". */
export function expiryA11yLabel(status: ExpiryStatus, expiresAt: string | null): string {
  switch (status.kind) {
    case 'none':
      return t.inventory.expiry.none;
    case 'today':
      return t.inventory.expiry.today;
    case 'expired':
      return t.inventory.expiry.expired(status.days);
    default:
      return status.days > A11Y_DATE_AFTER_DAYS && expiresAt
        ? t.inventory.expiry.on(formatShortDate(expiresAt))
        : t.inventory.expiry.inDays(status.days);
  }
}

export type ExpirySummary = { total: number; week: number; expired: number; noDate: number };

/** Counts for zone summaries and the "caducan esta semana" alert. */
export function summarizeExpiry(statuses: readonly ExpiryStatus[]): ExpirySummary {
  const summary: ExpirySummary = { total: statuses.length, week: 0, expired: 0, noDate: 0 };
  for (const status of statuses) {
    if (status.kind === 'none') summary.noDate += 1;
    else if (status.kind === 'expired') {
      summary.expired += 1;
      summary.week += 1;
    } else if (status.kind === 'today' || status.days <= WEEK_DAYS) summary.week += 1;
  }
  return summary;
}

/** Sub-line of a zone summary, e.g. "1 caduca esta semana · 1 sin fecha". */
export function summaryLine(summary: ExpirySummary): string {
  const parts: string[] = [];
  if (summary.week > 0) parts.push(t.ui.zoneSummary.expiringWeek(summary.week));
  if (summary.expired > 0) parts.push(t.ui.zoneSummary.expired(summary.expired));
  if (summary.noDate > 0) parts.push(t.ui.zoneSummary.noDate(summary.noDate));
  return parts.length > 0 ? parts.join(' · ') : t.ui.zoneSummary.allGood;
}
