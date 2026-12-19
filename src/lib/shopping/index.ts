import type { Unit } from '@/db/enums';
import { totalStock, type BatchLike } from '@/lib/stock/fefo';
import { convert } from '@/lib/units';

export type MinStockProduct = {
  id: string;
  name: string;
  normalizedName: string;
  minStock: number;
  /** Unit `minStock` is expressed in. */
  unit: Unit;
};

export type ShoppingCandidate = {
  name: string;
  normalizedName: string;
  productId: string | null;
  quantity: number | null;
  unit: Unit | null;
  source: 'min_stock' | 'reverse';
  reason: string | null;
  recipeId: string | null;
};

/** Products whose stock fell below their minimum, with the amount needed to get back to it. */
export function minStockCandidates(
  products: readonly MinStockProduct[],
  batchesByProduct: ReadonlyMap<string, readonly BatchLike[]>,
): ShoppingCandidate[] {
  const out: ShoppingCandidate[] = [];
  for (const p of products) {
    if (!(p.minStock > 0)) continue;
    const have = totalStock(batchesByProduct.get(p.id) ?? [], p.unit);
    if (have + 1e-9 >= p.minStock) continue;
    out.push({
      name: p.name,
      normalizedName: p.normalizedName,
      productId: p.id,
      quantity: Math.round((p.minStock - have) * 100) / 100,
      unit: p.unit,
      source: 'min_stock',
      reason: 'stock mínimo',
      recipeId: null,
    });
  }
  return out;
}

/** Dedupes candidates by `normalizedName`, keeping the first (so list the preferred source first). */
export function dedupeCandidates(candidates: readonly ShoppingCandidate[]): ShoppingCandidate[] {
  const seen = new Set<string>();
  return candidates.filter((c) =>
    seen.has(c.normalizedName) ? false : (seen.add(c.normalizedName), true),
  );
}

/** Candidates not already on the list (by `normalizedName`). */
export function newCandidates(
  existing: readonly { normalizedName: string }[],
  candidates: readonly ShoppingCandidate[],
): ShoppingCandidate[] {
  const have = new Set(existing.map((e) => e.normalizedName));
  return dedupeCandidates(candidates).filter((c) => !have.has(c.normalizedName));
}

/** Converts a bought quantity to the product unit when possible (used when moving to inventory). */
export function boughtQuantity(
  quantity: number | null,
  from: Unit | null,
  to: Unit,
): { quantity: number; unit: Unit } {
  if (!quantity || quantity <= 0) return { quantity: 1, unit: to };
  if (!from) return { quantity, unit: to };
  const converted = convert(quantity, from, to);
  return converted === null ? { quantity, unit: from } : { quantity: converted, unit: to };
}
