import { and, asc, eq, isNull } from 'drizzle-orm';

import type { Category, Zone } from '../enums';
import { products, stockBatches } from '../schema';
import type { AppDb } from '../types';
import { sortFefo } from '@/lib/stock/fefo';
import { normalizeName } from '@/lib/normalize';

export type InventoryEntry = {
  batch: typeof stockBatches.$inferSelect;
  product: typeof products.$inferSelect;
};

export type InventoryFilter = {
  zone?: Zone;
  category?: Category;
  search?: string;
};

/** Live batches with their product, soonest-expiring first, optionally filtered. */
export function listInventory(db: AppDb, filter: InventoryFilter = {}): InventoryEntry[] {
  const conditions = [isNull(stockBatches.deletedAt)];
  if (filter.zone) conditions.push(eq(stockBatches.zone, filter.zone));
  if (filter.category) conditions.push(eq(products.category, filter.category));
  const rows = db
    .select({ batch: stockBatches, product: products })
    .from(stockBatches)
    .innerJoin(products, eq(stockBatches.productId, products.id))
    .where(and(...conditions))
    .orderBy(asc(products.name))
    .all();
  const q = filter.search ? normalizeName(filter.search) : '';
  const filtered = q ? rows.filter((r) => r.product.normalizedName.includes(q)) : rows;
  const order = new Map(sortFefo(filtered.map((r) => r.batch)).map((b, i) => [b.id, i]));
  return filtered.sort((a, b) => order.get(a.batch.id)! - order.get(b.batch.id)!);
}
