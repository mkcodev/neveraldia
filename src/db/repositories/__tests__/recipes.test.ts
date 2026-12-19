/**
 * @jest-environment node
 */
import { history } from '../../schema';
import { ApplyError } from '../quick';
import {
  cookRecipe,
  listCooked,
  listRecipeMatches,
  loadRecipes,
  loadStock,
  reverseSuggestions,
} from '../recipes';
import { findOrCreateProduct } from '../products';
import { addBatch, listLiveBatches } from '../stock';
import { createTestDb, testContext } from '../../test-utils';
import type { Recipe } from '@/lib/recipes/schema';

const recipe: Recipe = {
  id: 'arroz-con-pollo',
  name: 'Arroz con pollo',
  minutes: 40,
  servings: 4,
  ingredients: [
    { name: 'Pollo', normalizedName: 'pollo', quantity: 500, unit: 'g', optional: false },
    { name: 'Arroz', normalizedName: 'arroz', quantity: 300, unit: 'g', optional: false },
  ],
  steps: ['Cocinar'],
  tags: [],
};

function setup() {
  const db = createTestDb();
  const ctx = testContext();
  const chicken = findOrCreateProduct(db, { name: 'Pollo' }, ctx);
  const rice = findOrCreateProduct(db, { name: 'Arroz' }, ctx);
  addBatch(
    db,
    { productId: chicken.id, quantity: 600, unit: 'g', zone: 'fridge', expiresAt: '2026-03-12' },
    ctx,
  );
  addBatch(db, { productId: rice.id, quantity: 1, unit: 'kg', zone: 'pantry' }, ctx);
  return { db, ctx, chicken, rice };
}

describe('recipes repository', () => {
  it('loads valid recipes and ignores an invalid file', () => {
    expect(loadRecipes([recipe])).toHaveLength(1);
    expect(loadRecipes([{ id: 'Bad Id' }])).toEqual([]);
    expect(loadRecipes()).toEqual([]);
  });
  it('lists matches from the real stock', () => {
    const { db } = setup();
    expect(loadStock(db)).toHaveLength(2);
    expect(listRecipeMatches(db, 'cookable', [recipe]).map((m) => m.recipe.id)).toEqual([
      'arroz-con-pollo',
    ]);
  });
  it('cooks: consumes confirmed lines by FEFO, logs history and the cooked recipe', () => {
    const { db, ctx, chicken, rice } = setup();
    cookRecipe(
      db,
      recipe,
      4,
      [
        { name: 'pollo', quantity: 500, unit: 'g' },
        { name: 'arroz', quantity: 300, unit: 'g' },
      ],
      '2026-03-10',
      ctx,
    );
    expect(listLiveBatches(db, chicken.id)[0].quantity).toBe(100);
    expect(listLiveBatches(db, rice.id)[0].quantity).toBeCloseTo(0.7);
    expect(listCooked(db)).toEqual([
      expect.objectContaining({ recipeId: 'arroz-con-pollo', servings: 4 }),
    ]);
    expect(
      db
        .select()
        .from(history)
        .all()
        .filter((h) => h.reason === 'recipe'),
    ).toHaveLength(2);
  });
  it('is atomic: an uncoverable line leaves stock and log untouched', () => {
    const { db, ctx, chicken } = setup();
    const before = db.select().from(history).all().length;
    expect(() =>
      cookRecipe(
        db,
        recipe,
        4,
        [
          { name: 'pollo', quantity: 500, unit: 'g' },
          { name: 'arroz', quantity: 5, unit: 'kg' },
        ],
        '2026-03-10',
        ctx,
      ),
    ).toThrow(ApplyError);
    expect(listLiveBatches(db, chicken.id)[0].quantity).toBe(600);
    expect(db.select().from(history).all()).toHaveLength(before);
    expect(listCooked(db)).toHaveLength(0);
  });
});

describe('reverseSuggestions', () => {
  it('suggests what a nearly-cookable recipe still needs', () => {
    const { db } = setup();
    const withSalt: Recipe = {
      ...recipe,
      ingredients: [
        ...recipe.ingredients,
        { name: 'Sal', normalizedName: 'sal', quantity: 1, unit: 'g', optional: false },
      ],
    };
    const out = reverseSuggestions(db, '2026-03-10', [withSalt]);
    expect(out.suggestions.map((s) => s.name)).toEqual(['Sal']);
    expect(out.alreadyHave).toEqual(['Arroz', 'Pollo']);
  });
});
