import { and, eq, isNull } from 'drizzle-orm';

import type { Unit, Zone, BatchSource } from '../enums';
import { history, products, stockBatches } from '../schema';
import type { AppDb } from '../types';
import { defaultContext, type RepoContext } from './context';
import { planConsume } from '@/lib/stock/fefo';
import { convert } from '@/lib/units';

export type NewBatch = {
  productId: string;
  quantity: number;
  unit: Unit;
  zone: Zone;
  expiresAt?: string | null;
  unitPrice?: number | null;
  source?: BatchSource;
};

export class StockError extends Error {}

function productOrThrow(db: AppDb, productId: string) {
  const product = db.select().from(products).where(eq(products.id, productId)).get();
  if (!product || product.deletedAt !== null) throw new StockError(`Unknown product ${productId}`);
  return product;
}

export function listLiveBatches(db: AppDb, productId?: string) {
  const live = isNull(stockBatches.deletedAt);
  return db
    .select()
    .from(stockBatches)
    .where(productId ? and(live, eq(stockBatches.productId, productId)) : live)
    .all();
}

/** Adds a batch and logs it. Returns the batch id and the history ids it created. */
export function addBatch(db: AppDb, input: NewBatch, ctx: RepoContext = defaultContext) {
  if (!(input.quantity > 0)) throw new StockError('Quantity must be positive');
  return db.transaction((tx) => {
    const product = productOrThrow(tx, input.productId);
    const now = ctx.now();
    const batchId = ctx.uuid();
    tx.insert(stockBatches)
      .values({
        id: batchId,
        createdAt: now,
        updatedAt: now,
        productId: input.productId,
        quantity: input.quantity,
        unit: input.unit,
        zone: input.zone,
        expiresAt: input.expiresAt ?? null,
        unitPrice: input.unitPrice ?? null,
        source: input.source ?? 'manual',
      })
      .run();
    const historyId = ctx.uuid();
    tx.insert(history)
      .values({
        id: historyId,
        createdAt: now,
        updatedAt: now,
        productId: product.id,
        batchId,
        productName: product.name,
        action: 'added',
        quantity: input.quantity,
        unit: input.unit,
        price: input.unitPrice != null ? input.unitPrice * input.quantity : null,
        reason: 'manual',
        occurredAt: now,
      })
      .run();
    tx.update(products)
      .set({ useCount: product.useCount + 1, updatedAt: now })
      .where(eq(products.id, product.id))
      .run();
    return { batchId, historyIds: [historyId] };
  });
}

/**
 * Takes `quantity` of a product following FEFO and logs one history row per batch touched.
 * Throws (and changes nothing) when there is not enough stock.
 */
export function consume(
  db: AppDb,
  input: {
    productId: string;
    quantity: number;
    unit: Unit;
    action: 'consumed' | 'thrown';
    reason?: string;
  },
  ctx: RepoContext = defaultContext,
) {
  return db.transaction((tx) => {
    const product = productOrThrow(tx, input.productId);
    const batches = listLiveBatches(tx, input.productId);
    const plan = planConsume(batches, input.quantity, input.unit);
    if (plan.shortfall > 0) throw new StockError('Not enough stock');
    const now = ctx.now();
    const historyIds: string[] = [];
    for (const step of plan.steps) {
      const batch = batches.find((b) => b.id === step.batchId)!;
      tx.update(stockBatches)
        .set({
          quantity: step.remaining,
          updatedAt: now,
          deletedAt: step.remaining === 0 ? now : null,
        })
        .where(eq(stockBatches.id, batch.id))
        .run();
      const id = ctx.uuid();
      historyIds.push(id);
      tx.insert(history)
        .values({
          id,
          createdAt: now,
          updatedAt: now,
          productId: product.id,
          batchId: batch.id,
          productName: product.name,
          action: input.action,
          quantity: step.taken,
          unit: batch.unit,
          price: batch.unitPrice != null ? batch.unitPrice * step.taken : null,
          reason: input.reason ?? 'manual',
          occurredAt: now,
        })
        .run();
    }
    return { historyIds };
  });
}

/** Takes `quantity` (default: all of it) out of one specific batch and logs it. */
export function consumeBatch(
  db: AppDb,
  input: { batchId: string; quantity?: number; action: 'consumed' | 'thrown'; reason?: string },
  ctx: RepoContext = defaultContext,
) {
  return db.transaction((tx) => {
    const batch = tx.select().from(stockBatches).where(eq(stockBatches.id, input.batchId)).get();
    if (!batch || batch.deletedAt !== null) throw new StockError('Unknown batch');
    const qty = input.quantity ?? batch.quantity;
    if (!(qty > 0) || qty > batch.quantity + 1e-9) throw new StockError('Invalid quantity');
    const product = productOrThrow(tx, batch.productId);
    const now = ctx.now();
    const remaining = Math.max(0, batch.quantity - qty);
    tx.update(stockBatches)
      .set({ quantity: remaining, updatedAt: now, deletedAt: remaining === 0 ? now : null })
      .where(eq(stockBatches.id, batch.id))
      .run();
    const id = ctx.uuid();
    tx.insert(history)
      .values({
        id,
        createdAt: now,
        updatedAt: now,
        productId: product.id,
        batchId: batch.id,
        productName: product.name,
        action: input.action,
        quantity: qty,
        unit: batch.unit,
        price: batch.unitPrice != null ? batch.unitPrice * qty : null,
        reason: input.reason ?? 'manual',
        occurredAt: now,
      })
      .run();
    return { historyIds: [id] };
  });
}

/**
 * Moves (part of) a batch to the freezer. Logs `frozen` on the source batch and `added`
 * (reason `freeze`) on the new freezer batch; undo both with `undoMany`.
 */
export function freezeBatch(
  db: AppDb,
  input: { batchId: string; quantity?: number; expiresAt?: string | null },
  ctx: RepoContext = defaultContext,
) {
  return db.transaction((tx) => {
    const batch = tx.select().from(stockBatches).where(eq(stockBatches.id, input.batchId)).get();
    if (!batch || batch.deletedAt !== null) throw new StockError('Unknown batch');
    const qty = input.quantity ?? batch.quantity;
    if (!(qty > 0) || qty > batch.quantity) throw new StockError('Invalid quantity');
    const product = productOrThrow(tx, batch.productId);
    const now = ctx.now();
    const remaining = batch.quantity - qty;
    tx.update(stockBatches)
      .set({ quantity: remaining, updatedAt: now, deletedAt: remaining === 0 ? now : null })
      .where(eq(stockBatches.id, batch.id))
      .run();
    const newBatchId = ctx.uuid();
    tx.insert(stockBatches)
      .values({
        id: newBatchId,
        createdAt: now,
        updatedAt: now,
        productId: batch.productId,
        quantity: qty,
        unit: batch.unit,
        zone: 'freezer',
        expiresAt: input.expiresAt ?? null,
        unitPrice: batch.unitPrice,
        currency: batch.currency,
        source: batch.source,
      })
      .run();
    const frozenId = ctx.uuid();
    const addedId = ctx.uuid();
    const row = {
      createdAt: now,
      updatedAt: now,
      productId: product.id,
      productName: product.name,
      unit: batch.unit,
      quantity: qty,
      occurredAt: now,
    };
    tx.insert(history)
      .values({ ...row, id: frozenId, batchId: batch.id, action: 'frozen', reason: 'manual' })
      .run();
    tx.insert(history)
      .values({ ...row, id: addedId, batchId: newBatchId, action: 'added', reason: 'freeze' })
      .run();
    return { newBatchId, historyIds: [frozenId, addedId] };
  });
}

/**
 * Undoes a history row by inserting the inverse movement (never updating or deleting history).
 * `added` is reversed by taking the quantity back out; any other action by putting it back.
 */
export function undoMany(db: AppDb, historyIds: string[], ctx: RepoContext = defaultContext) {
  return db.transaction((tx) => {
    const created: string[] = [];
    for (const id of historyIds) {
      const row = tx.select().from(history).where(eq(history.id, id)).get();
      if (!row) throw new StockError(`Unknown history row ${id}`);
      if (row.undoOf) throw new StockError('Cannot undo an undo');
      const already = tx.select().from(history).where(eq(history.undoOf, id)).get();
      if (already) throw new StockError('Already undone');
      if (!row.batchId) throw new StockError('Row has no batch');
      const batch = tx.select().from(stockBatches).where(eq(stockBatches.id, row.batchId)).get();
      if (!batch) throw new StockError('Batch no longer exists');
      const q = convert(row.quantity, row.unit, batch.unit) ?? row.quantity;
      const now = ctx.now();
      let inverse: 'added' | 'consumed';
      if (row.action === 'added') {
        if (batch.quantity + 1e-9 < q) throw new StockError('Stock already used');
        const left = Math.max(0, batch.quantity - q);
        tx.update(stockBatches)
          .set({ quantity: left, updatedAt: now, deletedAt: left === 0 ? now : null })
          .where(eq(stockBatches.id, batch.id))
          .run();
        inverse = 'consumed';
      } else {
        tx.update(stockBatches)
          .set({ quantity: batch.quantity + q, updatedAt: now, deletedAt: null })
          .where(eq(stockBatches.id, batch.id))
          .run();
        inverse = 'added';
      }
      const newId = ctx.uuid();
      created.push(newId);
      tx.insert(history)
        .values({
          id: newId,
          createdAt: now,
          updatedAt: now,
          productId: row.productId,
          batchId: row.batchId,
          productName: row.productName,
          action: inverse,
          quantity: row.quantity,
          unit: row.unit,
          price: row.price,
          reason: 'undo',
          undoOf: id,
          occurredAt: now,
        })
        .run();
    }
    return { historyIds: created };
  });
}
