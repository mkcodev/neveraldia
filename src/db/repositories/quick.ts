import { and, eq, isNull } from 'drizzle-orm';

import { freezerExpiry } from '@/lib/freeze';
import { addDays } from '@/lib/dates';
import { nameVariants } from '@/lib/parser';
import { planConsume, totalStock } from '@/lib/stock/fefo';
import type { Unit, Zone } from '../enums';
import { products } from '../schema';
import type { AppDb } from '../types';
import { defaultContext, type RepoContext } from './context';
import { findOrCreateProduct, searchProducts } from './products';
import { addBatch, consume, freezeBatch, listLiveBatches, StockError } from './stock';

export type QuickAction = 'added' | 'consumed' | 'frozen' | 'thrown';

export type QuickItem = {
  action: QuickAction;
  /** Normalized name, singular or plural. */
  name: string;
  quantity: number;
  unit: Unit;
  zone?: Zone;
  /** Stored in history; defaults to `nl`. */
  reason?: string;
};

export type ItemProblem = 'unknown_product' | 'insufficient' | 'invalid';

export class ApplyError extends Error {
  constructor(
    readonly index: number,
    readonly problem: ItemProblem,
  ) {
    super(`Item ${index}: ${problem}`);
  }
}

/** Finds the catalogue product a typed name refers to: exact variant first, then best search hit. */
export function resolveProduct(db: AppDb, name: string) {
  for (const variant of nameVariants(name)) {
    const hit = db
      .select()
      .from(products)
      .where(and(eq(products.normalizedName, variant), isNull(products.deletedAt)))
      .get();
    if (hit) return hit;
  }
  const [best] = searchProducts(db, nameVariants(name)[1] ?? name, 1);
  return best ?? null;
}

/** Checks every item against current stock without changing anything. */
export function previewItems(db: AppDb, items: readonly QuickItem[]): (ItemProblem | null)[] {
  return items.map((item) => {
    if (!(item.quantity > 0) || !item.name.trim()) return 'invalid';
    if (item.action === 'added') return null;
    const product = resolveProduct(db, item.name);
    if (!product) return 'unknown_product';
    const batches = listLiveBatches(db, product.id).filter(
      (b) => item.action !== 'frozen' || b.zone !== 'freezer',
    );
    return planConsume(batches, item.quantity, item.unit).shortfall > 0 ||
      totalStock(batches, item.unit) <= 0
      ? 'insufficient'
      : null;
  });
}

/**
 * Applies confirmed items atomically: either every movement is stored or none is.
 * Throws `ApplyError` naming the first failing item. Returns the history ids for undo.
 */
export function applyItems(
  db: AppDb,
  items: readonly QuickItem[],
  today: string,
  ctx: RepoContext = defaultContext,
) {
  return db.transaction((tx) => {
    const historyIds: string[] = [];
    items.forEach((item, index) => {
      if (!(item.quantity > 0) || !item.name.trim()) throw new ApplyError(index, 'invalid');
      try {
        if (item.action === 'added') {
          const existing = resolveProduct(tx, item.name);
          const product =
            existing ??
            findOrCreateProduct(tx, { name: capitalize(item.name), defaultUnit: item.unit }, ctx);
          const zone = item.zone ?? product.defaultZone;
          const expiresAt = product.shelfLifeDays ? addDays(today, product.shelfLifeDays) : null;
          historyIds.push(
            ...addBatch(
              tx,
              { productId: product.id, quantity: item.quantity, unit: item.unit, zone, expiresAt },
              ctx,
            ).historyIds,
          );
          return;
        }
        const product = resolveProduct(tx, item.name);
        if (!product) throw new ApplyError(index, 'unknown_product');
        if (item.action === 'consumed' || item.action === 'thrown') {
          historyIds.push(
            ...consume(
              tx,
              {
                productId: product.id,
                quantity: item.quantity,
                unit: item.unit,
                action: item.action,
                reason: item.reason ?? 'nl',
              },
              ctx,
            ).historyIds,
          );
          return;
        }
        const batches = listLiveBatches(tx, product.id).filter((b) => b.zone !== 'freezer');
        const plan = planConsume(batches, item.quantity, item.unit);
        if (plan.shortfall > 0 || plan.steps.length === 0)
          throw new ApplyError(index, 'insufficient');
        for (const step of plan.steps) {
          historyIds.push(
            ...freezeBatch(
              tx,
              {
                batchId: step.batchId,
                quantity: step.taken,
                expiresAt: freezerExpiry(product.shelfLifeDays, today),
              },
              ctx,
            ).historyIds,
          );
        }
      } catch (e) {
        if (e instanceof ApplyError) throw e;
        if (e instanceof StockError)
          throw new ApplyError(
            index,
            e.message === 'Not enough stock' ? 'insufficient' : 'invalid',
          );
        throw e;
      }
    });
    return { historyIds };
  });
}

function capitalize(name: string) {
  return name.charAt(0).toUpperCase() + name.slice(1);
}
