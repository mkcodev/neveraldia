import { addDays } from './dates';

/** Frozen food keeps for at least 90 days; longer shelf lives are respected. */
export function freezerExpiry(shelfLifeDays: number | null, today: string): string | null {
  return shelfLifeDays ? addDays(today, Math.max(shelfLifeDays, 90)) : null;
}
