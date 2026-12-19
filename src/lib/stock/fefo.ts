import type { Unit } from '@/db/enums';
import { convert } from '@/lib/units';

export type BatchLike = {
  id: string;
  quantity: number;
  unit: Unit;
  /** `YYYY-MM-DD` or null (no expiry). */
  expiresAt: string | null;
  createdAt: number;
};

/** First-expired-first-out: earliest expiry first, batches without expiry last, ties by age. */
export function sortFefo<T extends BatchLike>(batches: readonly T[]): T[] {
  return [...batches].sort((a, b) => {
    if (a.expiresAt !== b.expiresAt) {
      if (a.expiresAt === null) return 1;
      if (b.expiresAt === null) return -1;
      return a.expiresAt < b.expiresAt ? -1 : 1;
    }
    return a.createdAt - b.createdAt;
  });
}

/** Sum of the quantities convertible to `unit`; incompatible batches are ignored. */
export function totalStock(batches: readonly BatchLike[], unit: Unit): number {
  let total = 0;
  for (const b of batches) {
    const q = convert(b.quantity, b.unit, unit);
    if (q !== null) total += q;
  }
  return total;
}

export type ConsumeStep = {
  batchId: string;
  /** Amount taken from the batch, in the batch's own unit. */
  taken: number;
  /** Quantity left in the batch, in the batch's own unit (0 means the batch is used up). */
  remaining: number;
};

export type ConsumePlan = {
  steps: ConsumeStep[];
  /** Part of the requested amount that could not be covered, in the requested unit. */
  shortfall: number;
};

const EPS = 1e-9;

/** Plans how to take `quantity` (in `unit`) from the batches following FEFO. Pure: changes nothing. */
export function planConsume(
  batches: readonly BatchLike[],
  quantity: number,
  unit: Unit,
): ConsumePlan {
  if (!(quantity > 0)) return { steps: [], shortfall: 0 };
  const steps: ConsumeStep[] = [];
  let left = quantity;
  for (const b of sortFefo(batches)) {
    if (left <= EPS) break;
    const available = convert(b.quantity, b.unit, unit);
    if (available === null || available <= EPS) continue;
    const takeInUnit = Math.min(available, left);
    const taken = convert(takeInUnit, unit, b.unit) as number;
    const remaining = takeInUnit >= available - EPS ? 0 : b.quantity - taken;
    steps.push({
      batchId: b.id,
      taken: takeInUnit >= available - EPS ? b.quantity : taken,
      remaining,
    });
    left -= takeInUnit;
  }
  return { steps, shortfall: left > EPS ? left : 0 };
}
