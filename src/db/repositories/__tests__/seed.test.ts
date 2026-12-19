/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import seedData from '@/data/products-seed.json';
import { seedSchema } from '@/data/seed-schema';
import { normalizeName } from '@/lib/normalize';
import { products } from '../../schema';
import { seedProducts } from '../seed';
import { createTestDb, testContext } from '../../test-utils';

describe('products seed data', () => {
  const items = seedSchema.parse(seedData);
  it('is valid and has about 200 entries', () => {
    expect(items.length).toBeGreaterThanOrEqual(180);
    expect(items.length).toBeLessThanOrEqual(260);
  });
  it('has unique, canonical normalizedName values', () => {
    expect(new Set(items.map((i) => i.normalizedName)).size).toBe(items.length);
    for (const i of items) expect(i.normalizedName).toBe(normalizeName(i.name));
  });
});

describe('seedProducts', () => {
  it('loads the catalogue once, without duplicates', () => {
    const db = createTestDb();
    const ctx = testContext();
    const inserted = seedProducts(db, ctx);
    expect(inserted).toBe(seedSchema.parse(seedData).length);
    expect(seedProducts(db, ctx)).toBe(0);
    expect(db.select().from(products).all()).toHaveLength(inserted);
  });
  it('keeps products the user already created', () => {
    const db = createTestDb();
    db.insert(products)
      .values({
        id: 'mine',
        createdAt: 1,
        updatedAt: 1,
        name: 'Leche entera',
        normalizedName: 'leche entera',
        category: 'other',
      })
      .run();
    seedProducts(db, testContext());
    expect(
      db.select().from(products).where(eq(products.normalizedName, 'leche entera')).all(),
    ).toEqual([expect.objectContaining({ id: 'mine', category: 'other' })]);
  });
});
