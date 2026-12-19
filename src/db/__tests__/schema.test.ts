/**
 * @jest-environment node
 */
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { eq } from 'drizzle-orm';
import path from 'node:path';

import * as schema from '../schema';

function createDb() {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '../../../drizzle') });
  return { sqlite, db };
}

const now = 1_700_000_000_000;
const base = { createdAt: now, updatedAt: now };

describe('migration 0', () => {
  it('creates every table of the data model', () => {
    const { sqlite } = createDb();
    const names = sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_\\_%' ESCAPE '\\'",
      )
      .all()
      .map((row) => (row as { name: string }).name);

    expect(names).toEqual(
      expect.arrayContaining([
        'products',
        'stock_batches',
        'history',
        'shopping_items',
        'ai_cache',
        'settings',
      ]),
    );
  });

  it('stores products with avgWeightG nullable and sensible defaults', () => {
    const { db } = createDb();
    db.insert(schema.products)
      .values({ id: 'p1', ...base, name: 'Yogur', normalizedName: 'yogur' })
      .run();

    const [row] = db.select().from(schema.products).where(eq(schema.products.id, 'p1')).all();
    expect(row.avgWeightG).toBeNull();
    expect(row.barcode).toBeNull();
    expect(row.deletedAt).toBeNull();
    expect(row.freezable).toBe(false);
    expect(row.defaultZone).toBe('fridge');
  });

  it('rejects a duplicated normalizedName', () => {
    const { db } = createDb();
    const insert = (id: string) =>
      db
        .insert(schema.products)
        .values({ id, ...base, name: 'Yogur', normalizedName: 'yogur' })
        .run();

    insert('p1');
    expect(() => insert('p2')).toThrow(/UNIQUE/i);
  });

  it('allows many products without barcode but not a repeated barcode', () => {
    const { db } = createDb();
    const insert = (id: string, name: string, barcode: string | null) =>
      db
        .insert(schema.products)
        .values({ id, ...base, name, normalizedName: name, barcode })
        .run();

    insert('a', 'a', null);
    insert('b', 'b', null);
    insert('c', 'c', '8410000000001');
    expect(() => insert('d', 'd', '8410000000001')).toThrow(/UNIQUE/i);
  });

  it('stores batches with optional price and currency', () => {
    const { db } = createDb();
    db.insert(schema.products)
      .values({ id: 'p1', ...base, name: 'Leche', normalizedName: 'leche' })
      .run();
    db.insert(schema.stockBatches)
      .values({ id: 'b1', ...base, productId: 'p1', quantity: 2, unit: 'l', zone: 'fridge' })
      .run();

    const [batch] = db.select().from(schema.stockBatches).all();
    expect(batch.unitPrice).toBeNull();
    expect(batch.currency).toBeNull();
    expect(batch.expiresAt).toBeNull();
    expect(batch.source).toBe('manual');
  });

  it('keeps history rows linkable to the movement they undo', () => {
    const { db } = createDb();
    const row = {
      ...base,
      productName: 'Yogur',
      quantity: 1,
      unit: 'ud' as const,
      occurredAt: now,
    };
    db.insert(schema.history)
      .values({ id: 'h1', ...row, action: 'consumed' })
      .run();
    db.insert(schema.history)
      .values({ id: 'h2', ...row, action: 'added', reason: 'undo', undoOf: 'h1' })
      .run();

    const undo = db.select().from(schema.history).where(eq(schema.history.id, 'h2')).get();
    expect(undo?.undoOf).toBe('h1');
  });
});
