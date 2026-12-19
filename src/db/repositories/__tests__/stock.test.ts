/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { history, products } from '../../schema';
import {
  addBatch,
  consume,
  consumeBatch,
  freezeBatch,
  listLiveBatches,
  StockError,
  undoMany,
} from '../stock';
import { createTestDb, testContext } from '../../test-utils';

function setup() {
  const db = createTestDb();
  const ctx = testContext();
  db.insert(products)
    .values({
      id: 'milk',
      createdAt: 1,
      updatedAt: 1,
      name: 'Leche',
      normalizedName: 'leche',
      useCount: 0,
    })
    .run();
  return { db, ctx };
}

const total = (db: ReturnType<typeof setup>['db']) =>
  listLiveBatches(db, 'milk').reduce((s, b) => s + b.quantity, 0);

describe('addBatch', () => {
  it('stores the batch, logs it and bumps useCount', () => {
    const { db, ctx } = setup();
    addBatch(
      db,
      { productId: 'milk', quantity: 6, unit: 'ud', zone: 'fridge', expiresAt: '2026-01-10' },
      ctx,
    );
    expect(total(db)).toBe(6);
    expect(db.select().from(history).all()).toHaveLength(1);
    expect(db.select().from(products).where(eq(products.id, 'milk')).get()?.useCount).toBe(1);
  });
  it('rejects non-positive quantities and leaves no trace', () => {
    const { db, ctx } = setup();
    expect(() =>
      addBatch(db, { productId: 'milk', quantity: 0, unit: 'ud', zone: 'fridge' }, ctx),
    ).toThrow(StockError);
    expect(db.select().from(history).all()).toHaveLength(0);
  });
  it('rejects unknown products', () => {
    const { db, ctx } = setup();
    expect(() =>
      addBatch(db, { productId: 'nope', quantity: 1, unit: 'ud', zone: 'fridge' }, ctx),
    ).toThrow(StockError);
  });
});

describe('consume', () => {
  it('uses FEFO across batches and logs one row per batch', () => {
    const { db, ctx } = setup();
    addBatch(
      db,
      { productId: 'milk', quantity: 2, unit: 'ud', zone: 'fridge', expiresAt: '2026-01-05' },
      ctx,
    );
    addBatch(
      db,
      { productId: 'milk', quantity: 5, unit: 'ud', zone: 'fridge', expiresAt: '2026-02-01' },
      ctx,
    );
    const { historyIds } = consume(
      db,
      { productId: 'milk', quantity: 4, unit: 'ud', action: 'consumed' },
      ctx,
    );
    expect(historyIds).toHaveLength(2);
    expect(listLiveBatches(db, 'milk').map((b) => [b.expiresAt, b.quantity])).toEqual([
      ['2026-02-01', 3],
    ]);
  });
  it('fails without changing anything when stock is insufficient', () => {
    const { db, ctx } = setup();
    addBatch(db, { productId: 'milk', quantity: 2, unit: 'ud', zone: 'fridge' }, ctx);
    expect(() =>
      consume(db, { productId: 'milk', quantity: 3, unit: 'ud', action: 'thrown' }, ctx),
    ).toThrow('Not enough stock');
    expect(total(db)).toBe(2);
    expect(db.select().from(history).all()).toHaveLength(1);
  });
});

describe('undoMany', () => {
  it('restores consumed stock by inserting inverse rows, never deleting history', () => {
    const { db, ctx } = setup();
    addBatch(
      db,
      { productId: 'milk', quantity: 2, unit: 'ud', zone: 'fridge', expiresAt: '2026-01-05' },
      ctx,
    );
    addBatch(
      db,
      { productId: 'milk', quantity: 5, unit: 'ud', zone: 'fridge', expiresAt: '2026-02-01' },
      ctx,
    );
    const { historyIds } = consume(
      db,
      { productId: 'milk', quantity: 4, unit: 'ud', action: 'consumed' },
      ctx,
    );
    const before = db.select().from(history).all().length;
    undoMany(db, historyIds, ctx);
    expect(total(db)).toBe(7);
    const rows = db.select().from(history).all();
    expect(rows).toHaveLength(before + 2);
    expect(
      rows
        .filter((r) => r.undoOf !== null)
        .every((r) => r.reason === 'undo' && r.action === 'added'),
    ).toBe(true);
  });
  it('cannot undo the same row twice or undo an undo', () => {
    const { db, ctx } = setup();
    addBatch(db, { productId: 'milk', quantity: 2, unit: 'ud', zone: 'fridge' }, ctx);
    const { historyIds } = consume(
      db,
      { productId: 'milk', quantity: 1, unit: 'ud', action: 'thrown' },
      ctx,
    );
    const { historyIds: undone } = undoMany(db, historyIds, ctx);
    expect(() => undoMany(db, historyIds, ctx)).toThrow('Already undone');
    expect(() => undoMany(db, undone, ctx)).toThrow('Cannot undo an undo');
    expect(total(db)).toBe(2);
  });
  it('undoing an add takes the stock back out', () => {
    const { db, ctx } = setup();
    const { historyIds } = addBatch(
      db,
      { productId: 'milk', quantity: 2, unit: 'ud', zone: 'fridge' },
      ctx,
    );
    undoMany(db, historyIds, ctx);
    expect(total(db)).toBe(0);
  });
});

describe('freezeBatch', () => {
  it('moves part of a batch to the freezer and can be undone as a group', () => {
    const { db, ctx } = setup();
    const { batchId } = addBatch(
      db,
      { productId: 'milk', quantity: 4, unit: 'ud', zone: 'fridge' },
      ctx,
    );
    const { historyIds } = freezeBatch(db, { batchId, quantity: 3, expiresAt: '2026-06-01' }, ctx);
    const zones = listLiveBatches(db, 'milk').map((b) => [b.zone, b.quantity]);
    expect(zones).toEqual(
      expect.arrayContaining([
        ['fridge', 1],
        ['freezer', 3],
      ]),
    );
    undoMany(db, historyIds, ctx);
    expect(listLiveBatches(db, 'milk').map((b) => [b.zone, b.quantity])).toEqual([['fridge', 4]]);
  });
});

describe('consumeBatch', () => {
  it('takes the whole batch by default and undo restores it', () => {
    const { db, ctx } = setup();
    addBatch(
      db,
      { productId: 'milk', quantity: 2, unit: 'ud', zone: 'fridge', expiresAt: '2026-01-05' },
      ctx,
    );
    const { batchId } = addBatch(
      db,
      { productId: 'milk', quantity: 5, unit: 'ud', zone: 'fridge', expiresAt: '2026-02-01' },
      ctx,
    );
    const { historyIds } = consumeBatch(db, { batchId, action: 'thrown' }, ctx);
    expect(total(db)).toBe(2);
    undoMany(db, historyIds, ctx);
    expect(total(db)).toBe(7);
  });
  it('rejects quantities above the batch and unknown batches', () => {
    const { db, ctx } = setup();
    const { batchId } = addBatch(
      db,
      { productId: 'milk', quantity: 2, unit: 'ud', zone: 'fridge' },
      ctx,
    );
    expect(() => consumeBatch(db, { batchId, quantity: 3, action: 'consumed' }, ctx)).toThrow(
      StockError,
    );
    expect(() => consumeBatch(db, { batchId: 'nope', action: 'consumed' }, ctx)).toThrow(
      StockError,
    );
    expect(total(db)).toBe(2);
  });
});
