import {
  daysBoxContent,
  expiryA11yLabel,
  expiryMetaLabel,
  formatShortDate,
  summarizeExpiry,
  summaryLine,
} from '@/components/expiry-display';
import type { ExpiryStatus } from '@/lib/expiry';

describe('formatShortDate', () => {
  it('formats a date string as "D mmm"', () => {
    expect(formatShortDate('2026-12-24')).toBe('24 dic');
    expect(formatShortDate('2027-01-02')).toBe('2 ene');
  });
});

describe('daysBoxContent', () => {
  it.each<[ExpiryStatus, { value: string; unit: string | null }]>([
    [
      { kind: 'expired', days: 1 },
      { value: '1', unit: 'día pas.' },
    ],
    [
      { kind: 'expired', days: 4 },
      { value: '4', unit: 'días pas.' },
    ],
    [{ kind: 'today' }, { value: 'Hoy', unit: null }],
    [
      { kind: 'soon', days: 1 },
      { value: '1', unit: 'día' },
    ],
    [
      { kind: 'soon', days: 3 },
      { value: '3', unit: 'días' },
    ],
    [
      { kind: 'ok', days: 12 },
      { value: '12', unit: 'días' },
    ],
    [{ kind: 'none' }, { value: '—', unit: null }],
  ])('%j', (status, expected) => {
    expect(daysBoxContent(status)).toEqual(expected);
  });
});

describe('expiryMetaLabel', () => {
  it('describes each state with its date', () => {
    expect(expiryMetaLabel({ kind: 'expired', days: 1 }, '2026-12-20')).toBe(
      'Caducado · desde el 20 dic',
    );
    expect(expiryMetaLabel({ kind: 'today' }, '2026-12-21')).toBe('Caduca hoy');
    expect(expiryMetaLabel({ kind: 'soon', days: 3 }, '2026-12-24')).toBe(
      'Caduca pronto · el 24 dic',
    );
    expect(expiryMetaLabel({ kind: 'ok', days: 12 }, '2027-01-02')).toBe('Bien · el 2 ene');
    expect(expiryMetaLabel({ kind: 'none' }, null)).toBe('Sin caducidad');
  });
});

describe('expiryA11yLabel', () => {
  it('reads the remaining days, or the date when far away', () => {
    expect(expiryA11yLabel({ kind: 'expired', days: 1 }, '2026-12-20')).toBe('Caducó ayer');
    expect(expiryA11yLabel({ kind: 'expired', days: 3 }, '2026-12-18')).toBe('Caducó hace 3 días');
    expect(expiryA11yLabel({ kind: 'today' }, '2026-12-21')).toBe('Caduca hoy');
    expect(expiryA11yLabel({ kind: 'soon', days: 1 }, '2026-12-22')).toBe('Caduca mañana');
    expect(expiryA11yLabel({ kind: 'ok', days: 14 }, '2027-01-04')).toBe('Caduca en 14 días');
    expect(expiryA11yLabel({ kind: 'ok', days: 15 }, '2027-01-05')).toBe('Caduca el 5 ene');
    expect(expiryA11yLabel({ kind: 'none' }, null)).toBe('Sin caducidad');
  });
});

describe('summarizeExpiry', () => {
  it('counts total, this week (expired included), expired and without date', () => {
    const statuses: ExpiryStatus[] = [
      { kind: 'expired', days: 1 },
      { kind: 'today' },
      { kind: 'soon', days: 3 },
      { kind: 'ok', days: 7 },
      { kind: 'ok', days: 8 },
      { kind: 'none' },
    ];
    expect(summarizeExpiry(statuses)).toEqual({ total: 6, week: 4, expired: 1, noDate: 1 });
  });

  it('returns zeros for an empty list', () => {
    expect(summarizeExpiry([])).toEqual({ total: 0, week: 0, expired: 0, noDate: 0 });
  });
});

describe('summaryLine', () => {
  it('joins the non-zero counts', () => {
    expect(summaryLine({ total: 3, week: 1, expired: 0, noDate: 1 })).toBe(
      '1 caduca esta semana · 1 sin fecha',
    );
    expect(summaryLine({ total: 5, week: 3, expired: 2, noDate: 0 })).toBe(
      '3 caducan esta semana · 2 caducados',
    );
  });

  it('says everything is fine when nothing is urgent', () => {
    expect(summaryLine({ total: 2, week: 0, expired: 0, noDate: 0 })).toBe('Todo en buen estado');
  });
});
