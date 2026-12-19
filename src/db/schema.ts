import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import {
  AI_CACHE_KINDS,
  BATCH_SOURCES,
  CATEGORIES,
  HISTORY_ACTIONS,
  SHOPPING_SOURCES,
  UNITS,
  ZONES,
} from './enums';

/**
 * Columns shared by the synced tables (ready for the v3 shared fridge):
 * UUID primary key (generated on the client), epoch-ms timestamps, soft delete.
 */
const baseColumns = {
  id: text('id').primaryKey(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  deletedAt: integer('deleted_at'),
};

/** Product catalogue: the "what". Seeded with common Spanish products in phase 1. */
export const products = sqliteTable(
  'products',
  {
    ...baseColumns,
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    category: text('category', { enum: CATEGORIES }).notNull().default('other'),
    defaultZone: text('default_zone', { enum: ZONES }).notNull().default('fridge'),
    defaultUnit: text('default_unit', { enum: UNITS }).notNull().default('ud'),
    freezable: integer('freezable', { mode: 'boolean' }).notNull().default(false),
    shelfLifeDays: integer('shelf_life_days'),
    minStock: real('min_stock'),
    barcode: text('barcode'),
    /** Average weight of one unit in grams. Reserved for ud<->g conversion; unused in the MVP. */
    avgWeightG: real('avg_weight_g'),
    useCount: integer('use_count').notNull().default(0),
  },
  (t) => [
    uniqueIndex('products_normalized_name_uq').on(t.normalizedName),
    uniqueIndex('products_barcode_uq').on(t.barcode),
    index('products_category_idx').on(t.category),
  ],
);

/** Stock batches: the "how much and until when". Total stock = sum of live batches. */
export const stockBatches = sqliteTable(
  'stock_batches',
  {
    ...baseColumns,
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    quantity: real('quantity').notNull(),
    unit: text('unit', { enum: UNITS }).notNull(),
    zone: text('zone', { enum: ZONES }).notNull(),
    /** `YYYY-MM-DD`, no time zone. */
    expiresAt: text('expires_at'),
    /** `YYYY-MM-DD`. Reserved for v2 (shelf life after opening). */
    openedAt: text('opened_at'),
    /** Optional price per unit. Base for the v2 statistics. */
    unitPrice: real('unit_price'),
    currency: text('currency'),
    source: text('source', { enum: BATCH_SOURCES }).notNull().default('manual'),
  },
  (t) => [
    index('stock_batches_product_idx').on(t.productId),
    index('stock_batches_zone_expires_idx').on(t.zone, t.expiresAt),
    index('stock_batches_expires_idx').on(t.expiresAt),
  ],
);

/**
 * Immutable log of stock actions. Rows are only ever inserted: undoing an action inserts
 * the inverse movement (with `undoOf` pointing to the original row), never an update or delete.
 */
export const history = sqliteTable(
  'history',
  {
    ...baseColumns,
    productId: text('product_id'),
    batchId: text('batch_id'),
    /** Copy of the name at the time, so the log survives product deletion. */
    productName: text('product_name').notNull(),
    action: text('action', { enum: HISTORY_ACTIONS }).notNull(),
    quantity: real('quantity').notNull(),
    unit: text('unit', { enum: UNITS }).notNull(),
    /** Monetary value of the action (quantity x unit price), when known. */
    price: real('price'),
    /** e.g. `expired`, `recipe`, `manual`, `nl`, `undo`. */
    reason: text('reason'),
    /** Id of the history row this movement reverses, if it is an undo. */
    undoOf: text('undo_of'),
    occurredAt: integer('occurred_at').notNull(),
  },
  (t) => [
    index('history_occurred_idx').on(t.occurredAt),
    index('history_action_occurred_idx').on(t.action, t.occurredAt),
    index('history_product_idx').on(t.productId),
  ],
);

export const shoppingItems = sqliteTable(
  'shopping_items',
  {
    ...baseColumns,
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    productId: text('product_id'),
    quantity: real('quantity'),
    unit: text('unit', { enum: UNITS }),
    source: text('source', { enum: SHOPPING_SOURCES }).notNull().default('manual'),
    /** Why it is suggested, e.g. "para arroz con pollo". */
    reason: text('reason'),
    recipeId: text('recipe_id'),
    checked: integer('checked', { mode: 'boolean' }).notNull().default(false),
    /** v2: repeat every N days. */
    recurrenceDays: integer('recurrence_days'),
    /** v2: next due date, `YYYY-MM-DD`. */
    nextDueAt: text('next_due_at'),
  },
  (t) => [
    index('shopping_items_checked_idx').on(t.checked),
    index('shopping_items_source_idx').on(t.source),
    index('shopping_items_next_due_idx').on(t.nextDueAt),
  ],
);

/** Cache of validated AI responses. */
export const aiCache = sqliteTable(
  'ai_cache',
  {
    id: text('id').primaryKey(),
    inputHash: text('input_hash').notNull(),
    kind: text('kind', { enum: AI_CACHE_KINDS }).notNull(),
    /** JSON already validated with Zod. */
    response: text('response').notNull(),
    createdAt: integer('created_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (t) => [
    uniqueIndex('ai_cache_input_hash_uq').on(t.inputHash),
    index('ai_cache_expires_idx').on(t.expiresAt),
  ],
);

/** Key/value app settings (e.g. the anonymous device id). */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

/** Log of cooked recipes (the recipes themselves live in `src/data/recipes.json`). */
export const cookedRecipes = sqliteTable(
  'cooked_recipes',
  {
    ...baseColumns,
    recipeId: text('recipe_id').notNull(),
    recipeName: text('recipe_name').notNull(),
    servings: integer('servings').notNull(),
    cookedAt: integer('cooked_at').notNull(),
  },
  (t) => [index('cooked_recipes_cooked_at_idx').on(t.cookedAt)],
);
