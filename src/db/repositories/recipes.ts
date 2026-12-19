import { desc, isNull } from 'drizzle-orm';

import recipesData from '@/data/recipes.json';
import {
  findRecipes,
  matchRecipe,
  planCook,
  type RecipeFilter,
  type StockEntry,
} from '@/lib/recipes/match';
import { recipesSchema, type Recipe } from '@/lib/recipes/schema';
import { suggestPurchases } from '@/lib/reverse-shopping';
import { cookedRecipes } from '../schema';
import type { AppDb } from '../types';
import { defaultContext, type RepoContext } from './context';
import { listInventory } from './inventory';
import { applyItems, type QuickItem } from './quick';

/** Recipes shipped in `src/data/recipes.json`, validated once. Invalid data yields no recipes. */
export function loadRecipes(raw: unknown = recipesData): Recipe[] {
  const parsed = recipesSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/** Current stock as simple entries for matching (all zones). */
export function loadStock(db: AppDb): StockEntry[] {
  return listInventory(db).map((e) => ({
    normalizedName: e.product.normalizedName,
    quantity: e.batch.quantity,
    unit: e.batch.unit,
    expiresAt: e.batch.expiresAt,
  }));
}

export function listRecipeMatches(
  db: AppDb,
  filter: RecipeFilter,
  recipes: Recipe[] = loadRecipes(),
) {
  return findRecipes(recipes, loadStock(db), filter);
}

export { matchRecipe, planCook };

/**
 * Cooks a recipe: consumes the confirmed lines by FEFO and logs it, atomically.
 * Throws `ApplyError` (from `applyItems`) and changes nothing if any line cannot be covered.
 */
export function cookRecipe(
  db: AppDb,
  recipe: Pick<Recipe, 'id' | 'name'>,
  servings: number,
  lines: readonly Pick<QuickItem, 'name' | 'quantity' | 'unit'>[],
  today: string,
  ctx: RepoContext = defaultContext,
) {
  return db.transaction((tx) => {
    const { historyIds } = applyItems(
      tx,
      lines.map((l) => ({ ...l, action: 'consumed' as const, reason: 'recipe' })),
      today,
      ctx,
    );
    const now = ctx.now();
    tx.insert(cookedRecipes)
      .values({
        id: ctx.uuid(),
        createdAt: now,
        updatedAt: now,
        recipeId: recipe.id,
        recipeName: recipe.name,
        servings,
        cookedAt: now,
      })
      .run();
    return { historyIds };
  });
}

export function listCooked(db: AppDb, limit = 20) {
  return db
    .select()
    .from(cookedRecipes)
    .where(isNull(cookedRecipes.deletedAt))
    .orderBy(desc(cookedRecipes.cookedAt))
    .limit(limit)
    .all();
}

/** Purchase suggestions from the recipes that are a few ingredients away. */
export function reverseSuggestions(db: AppDb, today: string, recipes: Recipe[] = loadRecipes()) {
  return suggestPurchases(recipes, loadStock(db), { today });
}
