import type { Unit } from '@/db/enums';
import { daysBetween } from '@/lib/dates';
import { matchRecipe, type RecipeMatch, type StockEntry } from '@/lib/recipes/match';
import type { Recipe } from '@/lib/recipes/schema';

export type ReverseSuggestion = {
  name: string;
  normalizedName: string;
  /** Amount the first recipe needs, scaled to its own servings. */
  quantity: number;
  unit: Unit;
  /** Recipes that would be unlocked, best first. */
  recipes: { id: string; name: string }[];
  /** Human-readable reason, e.g. "para arroz con pollo y tortilla". */
  reason: string;
  priority: number;
};

export type ReverseResult = {
  suggestions: ReverseSuggestion[];
  /** Ingredients of the considered recipes the user already has: no need to buy them. */
  alreadyHave: string[];
};

export type ReverseOptions = {
  today: string;
  /** Most missing required ingredients a recipe may have to be considered (default 3). */
  maxMissing?: number;
  /** Most suggestions returned (default 10). */
  limit?: number;
};

/** Score of a recipe: closer to cookable is better; using food that expires soon is a bonus. */
export function recipeScore(match: RecipeMatch, today: string, maxMissing: number): number {
  let score = (maxMissing + 1 - match.missingCount) * 10;
  if (match.earliestExpiry) {
    const days = daysBetween(today, match.earliestExpiry);
    if (days <= 3) score += 15;
    else if (days <= 7) score += 8;
  }
  return score;
}

const joinNames = (names: string[]) =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;

/**
 * Suggests what to buy from the recipes that are 1 to `maxMissing` required ingredients away
 * from being cookable. Common ingredients are merged into a single suggestion that lists every
 * recipe it unlocks; presence rules are the same as in the recipes screen.
 */
export function suggestPurchases(
  recipes: readonly Recipe[],
  stock: readonly StockEntry[],
  opts: ReverseOptions,
): ReverseResult {
  const maxMissing = opts.maxMissing ?? 3;
  const limit = opts.limit ?? 10;
  const candidates = recipes
    .map((r) => matchRecipe(r, stock))
    .filter((m) => m.missingCount >= 1 && m.missingCount <= maxMissing)
    .map((m) => ({ match: m, score: recipeScore(m, opts.today, maxMissing) }))
    .sort((a, b) => b.score - a.score || a.match.recipe.name.localeCompare(b.match.recipe.name));

  const byIngredient = new Map<string, ReverseSuggestion>();
  const have = new Set<string>();

  for (const { match, score } of candidates) {
    for (const m of match.matches) {
      if (m.status !== 'ok') {
        if (m.ingredient.optional) continue;
        const key = m.ingredient.normalizedName;
        const existing = byIngredient.get(key);
        if (existing) {
          existing.recipes.push({ id: match.recipe.id, name: match.recipe.name });
          existing.priority += score;
        } else {
          byIngredient.set(key, {
            name: m.ingredient.name,
            normalizedName: key,
            quantity: m.ingredient.quantity,
            unit: m.ingredient.unit,
            recipes: [{ id: match.recipe.id, name: match.recipe.name }],
            reason: '',
            priority: score,
          });
        }
      } else {
        have.add(m.ingredient.name);
      }
    }
  }

  const suggestions = [...byIngredient.values()]
    .map((s) => ({ ...s, reason: `para ${joinNames(s.recipes.map((r) => r.name))}` }))
    .sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name))
    .slice(0, limit);

  const bought = new Set(suggestions.map((s) => s.name));
  return {
    suggestions,
    alreadyHave: [...have].filter((n) => !bought.has(n)).sort((a, b) => a.localeCompare(b)),
  };
}
