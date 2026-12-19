import { z } from 'zod';

import {
  BATCH_SOURCES,
  CATEGORIES,
  HISTORY_ACTIONS,
  SHOPPING_SOURCES,
  UNITS,
  ZONES,
} from '@/db/enums';

/** Bump when the backup layout changes; older versions must be migrated on import. */
export const BACKUP_VERSION = 1;

const base = {
  id: z.string().min(1),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  deletedAt: z.number().int().nullable(),
};
const unit = z.enum(UNITS);
const finite = z.number().finite();

export const productRow = z.object({
  ...base,
  name: z.string(),
  normalizedName: z.string(),
  category: z.enum(CATEGORIES),
  defaultZone: z.enum(ZONES),
  defaultUnit: unit,
  freezable: z.boolean(),
  shelfLifeDays: z.number().int().nullable(),
  minStock: finite.nullable(),
  barcode: z.string().nullable(),
  avgWeightG: finite.nullable(),
  useCount: z.number().int(),
});

export const batchRow = z.object({
  ...base,
  productId: z.string(),
  quantity: finite,
  unit,
  zone: z.enum(ZONES),
  expiresAt: z.string().nullable(),
  openedAt: z.string().nullable(),
  unitPrice: finite.nullable(),
  currency: z.string().nullable(),
  source: z.enum(BATCH_SOURCES),
});

export const historyRow = z.object({
  ...base,
  productId: z.string().nullable(),
  batchId: z.string().nullable(),
  productName: z.string(),
  action: z.enum(HISTORY_ACTIONS),
  quantity: finite,
  unit,
  price: finite.nullable(),
  reason: z.string().nullable(),
  undoOf: z.string().nullable(),
  occurredAt: z.number().int(),
});

export const shoppingRow = z.object({
  ...base,
  name: z.string(),
  normalizedName: z.string(),
  productId: z.string().nullable(),
  quantity: finite.nullable(),
  unit: unit.nullable(),
  source: z.enum(SHOPPING_SOURCES),
  reason: z.string().nullable(),
  recipeId: z.string().nullable(),
  checked: z.boolean(),
  recurrenceDays: z.number().int().nullable(),
  nextDueAt: z.string().nullable(),
});

export const cookedRow = z.object({
  ...base,
  recipeId: z.string(),
  recipeName: z.string(),
  servings: z.number().int(),
  cookedAt: z.number().int(),
});

export const settingRow = z.object({
  key: z.string(),
  value: z.string(),
  updatedAt: z.number().int(),
});

export const backupSchema = z.object({
  app: z.literal('neveraldia'),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.number().int(),
  data: z.object({
    products: z.array(productRow),
    stockBatches: z.array(batchRow),
    history: z.array(historyRow),
    shoppingItems: z.array(shoppingRow),
    cookedRecipes: z.array(cookedRow),
    settings: z.array(settingRow),
  }),
});
export type Backup = z.infer<typeof backupSchema>;
