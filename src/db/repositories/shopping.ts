import { and, asc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';

import { normalizeName } from '@/lib/normalize';
import {
  boughtQuantity,
  minStockCandidates,
  newCandidates,
  type ShoppingCandidate,
} from '@/lib/shopping';
import type { Unit, Zone } from '../enums';
import { products, shoppingItems, stockBatches } from '../schema';
import type { AppDb } from '../types';
import { defaultContext, type RepoContext } from './context';
import { findOrCreateProduct } from './products';
import { addBatch } from './stock';
import { addDays } from '@/lib/dates';

export type ShoppingItem = typeof shoppingItems.$inferSelect;

export class ShoppingError extends Error {}

/** Live items, pending first (oldest first), then checked ones. */
export function listShopping(db: AppDb): ShoppingItem[] {
  return db
    .select()
    .from(shoppingItems)
    .where(isNull(shoppingItems.deletedAt))
    .orderBy(asc(shoppingItems.checked), asc(shoppingItems.createdAt))
    .all();
}

export type NewShoppingItem = {
  name: string;
  quantity?: number | null;
  unit?: Unit | null;
  source?: ShoppingCandidate['source'] | 'manual';
  reason?: string | null;
  recipeId?: string | null;
  productId?: string | null;
};

/** Adds an item unless a pending one with the same normalized name exists (then returns that one). */
export function addShoppingItem(
  db: AppDb,
  input: NewShoppingItem,
  ctx: RepoContext = defaultContext,
) {
  const name = input.name.trim();
  const normalizedName = normalizeName(name);
  if (!normalizedName) throw new ShoppingError('Name is required');
  if (input.quantity != null && !(input.quantity > 0))
    throw new ShoppingError('Quantity must be positive');
  const existing = db
    .select()
    .from(shoppingItems)
    .where(
      and(
        eq(shoppingItems.normalizedName, normalizedName),
        eq(shoppingItems.checked, false),
        isNull(shoppingItems.deletedAt),
      ),
    )
    .get();
  if (existing) return { item: existing, created: false };
  const now = ctx.now();
  const id = ctx.uuid();
  db.insert(shoppingItems)
    .values({
      id,
      createdAt: now,
      updatedAt: now,
      name,
      normalizedName,
      productId: input.productId ?? null,
      quantity: input.quantity ?? null,
      unit: input.unit ?? null,
      source: input.source ?? 'manual',
      reason: input.reason ?? null,
      recipeId: input.recipeId ?? null,
    })
    .run();
  return {
    item: db.select().from(shoppingItems).where(eq(shoppingItems.id, id)).get()!,
    created: true,
  };
}

export function setChecked(
  db: AppDb,
  id: string,
  checked: boolean,
  ctx: RepoContext = defaultContext,
) {
  db.update(shoppingItems)
    .set({ checked, updatedAt: ctx.now() })
    .where(eq(shoppingItems.id, id))
    .run();
}

/** Soft delete. */
export function removeShoppingItem(db: AppDb, id: string, ctx: RepoContext = defaultContext) {
  const now = ctx.now();
  db.update(shoppingItems)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(shoppingItems.id, id))
    .run();
}

export function clearChecked(db: AppDb, ctx: RepoContext = defaultContext) {
  const now = ctx.now();
  db.update(shoppingItems)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(shoppingItems.checked, true), isNull(shoppingItems.deletedAt)))
    .run();
}

/** Minimum-stock candidates for every product that has a minimum and is running low. */
export function lowStockCandidates(db: AppDb): ShoppingCandidate[] {
  const withMin = db
    .select()
    .from(products)
    .where(and(isNotNull(products.minStock), isNull(products.deletedAt)))
    .all();
  if (withMin.length === 0) return [];
  const batches = db
    .select()
    .from(stockBatches)
    .where(
      and(
        isNull(stockBatches.deletedAt),
        inArray(
          stockBatches.productId,
          withMin.map((p) => p.id),
        ),
      ),
    )
    .all();
  const byProduct = new Map<string, typeof batches>();
  for (const b of batches) byProduct.set(b.productId, [...(byProduct.get(b.productId) ?? []), b]);
  return minStockCandidates(
    withMin.map((p) => ({
      id: p.id,
      name: p.name,
      normalizedName: p.normalizedName,
      minStock: p.minStock as number,
      unit: p.defaultUnit,
    })),
    byProduct,
  );
}

/**
 * Keeps the automatic (minimum-stock) items in sync: adds the missing ones and drops pending
 * automatic ones that are no longer needed. Manual and reverse items are never touched.
 */
export function syncMinStockItems(db: AppDb, ctx: RepoContext = defaultContext) {
  return db.transaction((tx) => {
    const wanted = lowStockCandidates(tx);
    const wantedNames = new Set(wanted.map((w) => w.normalizedName));
    const pending = listShopping(tx).filter((i) => !i.checked);
    const now = ctx.now();
    for (const stale of pending.filter(
      (i) => i.source === 'min_stock' && !wantedNames.has(i.normalizedName),
    )) {
      tx.update(shoppingItems)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(shoppingItems.id, stale.id))
        .run();
    }
    let added = 0;
    for (const c of newCandidates(pending, wanted)) {
      addShoppingItem(tx, c, ctx);
      added += 1;
    }
    return { added };
  });
}

export function setMinStock(
  db: AppDb,
  productId: string,
  minStock: number | null,
  ctx: RepoContext = defaultContext,
) {
  if (minStock !== null && !(minStock > 0)) throw new ShoppingError('Minimum must be positive');
  db.update(products)
    .set({ minStock, updatedAt: ctx.now() })
    .where(eq(products.id, productId))
    .run();
}

export type MoveOptions = { zone?: Zone; price?: number | null; quantity?: number; unit?: Unit };

/**
 * One-tap "bought": adds the item to the inventory (creating the product when needed) and removes
 * it from the list, atomically. Returns the history ids so the caller can offer undo.
 */
export function moveToInventory(
  db: AppDb,
  itemId: string,
  today: string,
  opts: MoveOptions = {},
  ctx: RepoContext = defaultContext,
) {
  return db.transaction((tx) => {
    const item = tx.select().from(shoppingItems).where(eq(shoppingItems.id, itemId)).get();
    if (!item || item.deletedAt !== null) throw new ShoppingError('Unknown item');
    const product = findOrCreateProduct(
      tx,
      { name: item.name, defaultUnit: item.unit ?? undefined },
      ctx,
    );
    const target = boughtQuantity(
      opts.quantity ?? item.quantity,
      opts.unit ?? item.unit,
      product.defaultUnit,
    );
    const result = addBatch(
      tx,
      {
        productId: product.id,
        quantity: target.quantity,
        unit: target.unit,
        zone: opts.zone ?? product.defaultZone,
        expiresAt: product.shelfLifeDays ? addDays(today, product.shelfLifeDays) : null,
        unitPrice: opts.price != null && opts.price > 0 ? opts.price / target.quantity : null,
        source: 'shopping',
      },
      ctx,
    );
    tx.update(shoppingItems)
      .set({ checked: true, productId: product.id, deletedAt: ctx.now(), updatedAt: ctx.now() })
      .where(eq(shoppingItems.id, itemId))
      .run();
    return { ...result, productId: product.id };
  });
}
