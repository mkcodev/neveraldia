import type { Unit } from '@/db/enums';
import { convert } from '@/lib/units';
import { nameVariants } from '@/lib/parser';
import type { Ingredient, Recipe } from './schema';

export type StockEntry = {
  normalizedName: string;
  quantity: number;
  unit: Unit;
  /** `YYYY-MM-DD` or null. */
  expiresAt: string | null;
};

export type IngredientMatch = {
  ingredient: Ingredient;
  /** `ok`: present (and enough when units are comparable); `short`: present but not enough; `missing`. */
  status: 'ok' | 'short' | 'missing';
  /** Stock expressed in the ingredient's unit; null when the units cannot be compared. */
  available: number | null;
  /** Unit the stock is kept in (first matching batch), for the cook confirmation. */
  stockUnit: Unit | null;
  earliestExpiry: string | null;
};

export type RecipeMatch = {
  recipe: Recipe;
  matches: IngredientMatch[];
  /** Required ingredients that are missing or short. */
  missingCount: number;
  canCook: boolean;
  /** Earliest expiry among the stock this recipe would use. */
  earliestExpiry: string | null;
};

const variantSet = (name: string) => new Set(nameVariants(name));

function sameProduct(a: string, b: string) {
  if (a === b) return true;
  const va = variantSet(a);
  return nameVariants(b).some((v) => va.has(v));
}

export function matchIngredient(
  ingredient: Ingredient,
  stock: readonly StockEntry[],
): IngredientMatch {
  const entries = stock.filter(
    (s) => s.quantity > 0 && sameProduct(s.normalizedName, ingredient.normalizedName),
  );
  if (entries.length === 0) {
    return {
      ingredient,
      status: 'missing',
      available: null,
      stockUnit: null,
      earliestExpiry: null,
    };
  }
  let total = 0;
  let comparable = true;
  for (const e of entries) {
    const q = convert(e.quantity, e.unit, ingredient.unit);
    if (q === null) comparable = false;
    else total += q;
  }
  const expiries = entries
    .map((e) => e.expiresAt)
    .filter((d): d is string => !!d)
    .sort();
  const enough = !comparable || total + 1e-9 >= ingredient.quantity;
  return {
    ingredient,
    status: enough ? 'ok' : 'short',
    available: comparable ? total : null,
    stockUnit: entries[0].unit,
    earliestExpiry: expiries[0] ?? null,
  };
}

export function matchRecipe(recipe: Recipe, stock: readonly StockEntry[]): RecipeMatch {
  const matches = recipe.ingredients.map((i) => matchIngredient(i, stock));
  const missingCount = matches.filter((m) => !m.ingredient.optional && m.status !== 'ok').length;
  const expiries = matches
    .map((m) => m.earliestExpiry)
    .filter((d): d is string => !!d)
    .sort();
  return {
    recipe,
    matches,
    missingCount,
    canCook: missingCount === 0,
    earliestExpiry: expiries[0] ?? null,
  };
}

export type RecipeFilter = 'cookable' | 'almost' | 'all';

const byExpiry = (a: string | null, b: string | null) =>
  a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1;

/** Matches every recipe, filters by mode and sorts: soonest-expiring ingredients first. */
export function findRecipes(
  recipes: readonly Recipe[],
  stock: readonly StockEntry[],
  filter: RecipeFilter = 'all',
) {
  return recipes
    .map((r) => matchRecipe(r, stock))
    .filter((m) =>
      filter === 'cookable'
        ? m.canCook
        : filter === 'almost'
          ? m.missingCount >= 1 && m.missingCount <= 2
          : true,
    )
    .sort(
      (a, b) =>
        a.missingCount - b.missingCount ||
        byExpiry(a.earliestExpiry, b.earliestExpiry) ||
        a.recipe.minutes - b.recipe.minutes ||
        a.recipe.name.localeCompare(b.recipe.name),
    );
}

export type CookLine = {
  name: string;
  quantity: number;
  unit: Unit;
  /** True when stock and recipe units cannot be compared: the user must confirm the amount. */
  needsAmount: boolean;
};

/**
 * Lines to confirm when cooking: every ingredient the user has, scaled to `servings`.
 * Units that cannot be compared with the stock default to 1 of the stock's unit.
 */
export function planCook(match: RecipeMatch, servings: number): CookLine[] {
  const factor = servings / match.recipe.servings;
  const lines: CookLine[] = [];
  for (const m of match.matches) {
    if (m.status === 'missing') continue;
    const wanted = m.ingredient.quantity * factor;
    if (m.available === null && m.stockUnit && m.stockUnit !== m.ingredient.unit) {
      lines.push({
        name: m.ingredient.normalizedName,
        quantity: 1,
        unit: m.stockUnit,
        needsAmount: true,
      });
      continue;
    }
    const quantity = m.available === null ? wanted : Math.min(wanted, m.available);
    lines.push({
      name: m.ingredient.normalizedName,
      quantity: Math.round(quantity * 100) / 100,
      unit: m.ingredient.unit,
      needsAmount: false,
    });
  }
  return lines.filter((l) => l.quantity > 0);
}
