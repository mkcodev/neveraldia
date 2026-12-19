import { eq } from 'drizzle-orm';

import { settings } from '../schema';
import type { AppDb } from '../types';
import { defaultContext, type RepoContext } from './context';

export const ADVANCE_DAYS_KEY = 'notify_advance_days';
export const DEFAULT_ADVANCE_DAYS = 2;

export function getSetting(db: AppDb, key: string): string | null {
  return db.select().from(settings).where(eq(settings.key, key)).get()?.value ?? null;
}

export function setSetting(
  db: AppDb,
  key: string,
  value: string,
  ctx: RepoContext = defaultContext,
) {
  const now = ctx.now();
  db.insert(settings)
    .values({ key, value, updatedAt: now })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } })
    .run();
}

/** Days of notice before expiry, clamped to 1-3. */
export function getAdvanceDays(db: AppDb): number {
  const n = Number(getSetting(db, ADVANCE_DAYS_KEY));
  return Number.isInteger(n) && n >= 1 && n <= 3 ? n : DEFAULT_ADVANCE_DAYS;
}

export function setAdvanceDays(db: AppDb, days: number, ctx: RepoContext = defaultContext) {
  if (!Number.isInteger(days) || days < 1 || days > 3) throw new Error('Advance days must be 1-3');
  setSetting(db, ADVANCE_DAYS_KEY, String(days), ctx);
}
