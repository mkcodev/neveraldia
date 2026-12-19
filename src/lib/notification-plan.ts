import { addDays, daysBetween } from './dates';

export type ExpiringItem = {
  name: string;
  /** `YYYY-MM-DD` */
  expiresAt: string;
  freezable: boolean;
  zone: 'fridge' | 'freezer' | 'pantry';
};

export type PlannedNotification = {
  /** Local date `YYYY-MM-DD` on which it fires, at `hour`:00. */
  date: string;
  hour: number;
  names: string[];
  /** Names of items worth freezing right now. */
  freezeNames: string[];
};

export type PlanOptions = {
  today: string;
  /** Local hour (0-23) at which notifications fire. */
  hour: number;
  /** Current local hour, to decide whether today's slot is still ahead. */
  nowHour: number;
  /** Days of notice before expiry (1-3). */
  advanceDays: number;
  /** How far ahead to schedule, in days. */
  horizonDays?: number;
};

const unique = (values: string[]) => [...new Set(values)];

/**
 * Groups expiring items into at most one notification per day. An item notifies
 * `advanceDays` before it expires; if that day has already passed but the item has not
 * expired yet, it notifies today (when the slot is still ahead) or tomorrow.
 * Frozen items and items past their date are ignored.
 */
export function planNotifications(
  items: readonly ExpiringItem[],
  opts: PlanOptions,
): PlannedNotification[] {
  const horizon = opts.horizonDays ?? 60;
  const todaySlotOpen = opts.nowHour < opts.hour;
  const byDate = new Map<string, ExpiringItem[]>();

  for (const item of items) {
    if (item.zone === 'freezer') continue;
    if (daysBetween(opts.today, item.expiresAt) < 0) continue;
    let fire = addDays(item.expiresAt, -opts.advanceDays);
    if (daysBetween(opts.today, fire) < 0 || (fire === opts.today && !todaySlotOpen)) {
      fire = todaySlotOpen ? opts.today : addDays(opts.today, 1);
    }
    if (daysBetween(fire, item.expiresAt) < 0) continue;
    if (daysBetween(opts.today, fire) > horizon) continue;
    byDate.set(fire, [...(byDate.get(fire) ?? []), item]);
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, group]) => ({
      date,
      hour: opts.hour,
      names: unique(group.map((i) => i.name)),
      freezeNames: unique(group.filter((i) => i.freezable).map((i) => i.name)),
    }));
}
