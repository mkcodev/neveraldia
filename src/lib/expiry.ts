import { daysBetween } from './dates';

export type ExpiryStatus =
  | { kind: 'none' }
  | { kind: 'expired'; days: number }
  | { kind: 'today' }
  | { kind: 'soon'; days: number }
  | { kind: 'ok'; days: number };

/** Days left (inclusive of "soon" threshold) before a batch is flagged as expiring soon. */
export const SOON_DAYS = 3;

/** Classifies an expiry date (`YYYY-MM-DD` or null) relative to `today`. */
export function expiryStatus(expiresAt: string | null, today: string): ExpiryStatus {
  if (!expiresAt) return { kind: 'none' };
  const days = daysBetween(today, expiresAt);
  if (days < 0) return { kind: 'expired', days: -days };
  if (days === 0) return { kind: 'today' };
  if (days <= SOON_DAYS) return { kind: 'soon', days };
  return { kind: 'ok', days };
}
