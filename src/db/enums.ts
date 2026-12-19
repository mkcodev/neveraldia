/** Closed value sets shared by the DB schema and Zod validators. */

export const ZONES = ['fridge', 'freezer', 'pantry'] as const;
export type Zone = (typeof ZONES)[number];

export const UNITS = ['ud', 'g', 'kg', 'ml', 'l'] as const;
export type Unit = (typeof UNITS)[number];

export const CATEGORIES = [
  'dairy',
  'meat',
  'fish',
  'vegetables',
  'fruit',
  'bakery',
  'eggs',
  'legumes',
  'grains',
  'pasta_rice',
  'canned',
  'sauces',
  'oils_spices',
  'frozen',
  'ready_meals',
  'drinks',
  'snacks_sweets',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const HISTORY_ACTIONS = ['added', 'consumed', 'frozen', 'thrown'] as const;
export type HistoryAction = (typeof HISTORY_ACTIONS)[number];

export const BATCH_SOURCES = ['manual', 'barcode', 'nl', 'shopping', 'receipt'] as const;
export type BatchSource = (typeof BATCH_SOURCES)[number];

export const SHOPPING_SOURCES = ['manual', 'min_stock', 'reverse', 'periodic'] as const;
export type ShoppingSource = (typeof SHOPPING_SOURCES)[number];

export const AI_CACHE_KINDS = ['parse', 'recipe_idea', 'reverse_idea'] as const;
export type AiCacheKind = (typeof AI_CACHE_KINDS)[number];
