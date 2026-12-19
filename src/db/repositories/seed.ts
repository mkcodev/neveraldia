import { eq } from 'drizzle-orm';

import seedData from '@/data/products-seed.json';
import { seedSchema } from '@/data/seed-schema';
import { products, settings } from '../schema';
import type { AppDb } from '../types';
import { defaultContext, type RepoContext } from './context';

/** Bump when `products-seed.json` gains entries; the seed then runs again (insert-or-ignore). */
export const SEED_VERSION = '1';
const SEED_KEY = 'products_seed_version';

/**
 * Loads the product catalogue once. Idempotent: guarded by a settings key and by the unique
 * `normalizedName` index, so products the user already created are never duplicated or changed.
 * Returns the number of products inserted.
 */
export function seedProducts(db: AppDb, ctx: RepoContext = defaultContext): number {
  const current = db.select().from(settings).where(eq(settings.key, SEED_KEY)).get();
  if (current?.value === SEED_VERSION) return 0;
  const items = seedSchema.parse(seedData);
  return db.transaction((tx) => {
    const now = ctx.now();
    let inserted = 0;
    for (const item of items) {
      const res = tx
        .insert(products)
        .values({ id: ctx.uuid(), createdAt: now, updatedAt: now, ...item })
        .onConflictDoNothing()
        .run();
      inserted += res.changes;
    }
    tx.insert(settings)
      .values({ key: SEED_KEY, value: SEED_VERSION, updatedAt: now })
      .onConflictDoUpdate({ target: settings.key, set: { value: SEED_VERSION, updatedAt: now } })
      .run();
    return inserted;
  });
}
