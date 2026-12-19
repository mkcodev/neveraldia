import { and, desc, eq, isNull, like, or } from 'drizzle-orm';

import { normalizeName } from '@/lib/normalize';
import type { Category, Unit, Zone } from '../enums';
import { products } from '../schema';
import type { AppDb } from '../types';
import { defaultContext, type RepoContext } from './context';

export type NewProduct = {
  name: string;
  category?: Category;
  defaultZone?: Zone;
  defaultUnit?: Unit;
  freezable?: boolean;
  shelfLifeDays?: number | null;
  barcode?: string | null;
};

/** Escapes LIKE wildcards so user input is matched literally. */
function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Autocomplete: prefix matches first, then word-start and contains matches; frequent products first.
 * An empty query returns the most used products.
 */
export function searchProducts(db: AppDb, query: string, limit = 8) {
  const q = normalizeName(query);
  const live = isNull(products.deletedAt);
  if (!q) {
    return db
      .select()
      .from(products)
      .where(live)
      .orderBy(desc(products.useCount), products.name)
      .limit(limit)
      .all();
  }
  const pattern = escapeLike(q);
  const rows = db
    .select()
    .from(products)
    .where(
      and(
        live,
        or(
          like(products.normalizedName, `${pattern}%` as string),
          like(products.normalizedName, `% ${pattern}%` as string),
          like(products.normalizedName, `%${pattern}%` as string),
        ),
      ),
    )
    .all();
  const rank = (n: string) => (n.startsWith(q) ? 0 : n.includes(` ${q}`) ? 1 : 2);
  return rows
    .sort(
      (a, b) =>
        rank(a.normalizedName) - rank(b.normalizedName) ||
        b.useCount - a.useCount ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}

/** Returns the product with that name (by `normalizedName`), creating it when missing. */
export function findOrCreateProduct(
  db: AppDb,
  input: NewProduct,
  ctx: RepoContext = defaultContext,
) {
  const name = input.name.trim();
  const normalizedName = normalizeName(name);
  if (!normalizedName) throw new Error('Product name is required');
  const existing = db
    .select()
    .from(products)
    .where(eq(products.normalizedName, normalizedName))
    .get();
  if (existing) {
    if (existing.deletedAt === null) {
      if (
        input.barcode &&
        !existing.barcode &&
        attachBarcode(db, existing.id, input.barcode, ctx)
      ) {
        return { ...existing, barcode: input.barcode };
      }
      return existing;
    }
    const now = ctx.now();
    db.update(products)
      .set({ deletedAt: null, updatedAt: now })
      .where(eq(products.id, existing.id))
      .run();
    return { ...existing, deletedAt: null, updatedAt: now };
  }
  const now = ctx.now();
  const row = {
    id: ctx.uuid(),
    createdAt: now,
    updatedAt: now,
    name,
    normalizedName,
    category: input.category ?? 'other',
    defaultZone: input.defaultZone ?? 'fridge',
    defaultUnit: input.defaultUnit ?? 'ud',
    freezable: input.freezable ?? false,
    shelfLifeDays: input.shelfLifeDays ?? null,
  } as const;
  db.insert(products).values(row).run();
  if (input.barcode) attachBarcode(db, row.id, input.barcode, ctx);
  return db.select().from(products).where(eq(products.id, row.id)).get()!;
}

export function findProductByBarcode(db: AppDb, barcode: string) {
  return (
    db
      .select()
      .from(products)
      .where(and(eq(products.barcode, barcode), isNull(products.deletedAt)))
      .get() ?? null
  );
}

/**
 * Remembers a barcode on a product so the next scan works offline. Returns false (and changes
 * nothing) when the barcode already belongs to a different product.
 */
export function attachBarcode(
  db: AppDb,
  productId: string,
  barcode: string,
  ctx: RepoContext = defaultContext,
) {
  const owner = db.select().from(products).where(eq(products.barcode, barcode)).get();
  if (owner) return owner.id === productId;
  db.update(products)
    .set({ barcode, updatedAt: ctx.now() })
    .where(eq(products.id, productId))
    .run();
  return true;
}
