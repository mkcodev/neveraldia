import { findRecipes, matchRecipe, planCook, type StockEntry } from '../match';
import { recipesSchema, type Recipe } from '../schema';

const ing = (
  normalizedName: string,
  quantity: number,
  unit: Recipe['ingredients'][0]['unit'],
  optional = false,
) => ({
  name: normalizedName,
  normalizedName,
  quantity,
  unit,
  optional,
});
const recipe = (
  id: string,
  ingredients: Recipe['ingredients'],
  extra: Partial<Recipe> = {},
): Recipe => ({
  id,
  name: id,
  minutes: 30,
  servings: 4,
  ingredients,
  steps: ['cocinar'],
  tags: [],
  ...extra,
});
const stock = (
  normalizedName: string,
  quantity: number,
  unit: StockEntry['unit'],
  expiresAt: string | null = null,
): StockEntry => ({
  normalizedName,
  quantity,
  unit,
  expiresAt,
});

describe('recipesSchema', () => {
  it('accepts the documented format and defaults optional/tags', () => {
    const parsed = recipesSchema.parse([
      {
        id: 'arroz-con-pollo',
        name: 'Arroz con pollo',
        minutes: 40,
        servings: 4,
        ingredients: [{ name: 'Pollo', normalizedName: 'pollo', quantity: 500, unit: 'g' }],
        steps: ['Cocinar'],
      },
    ]);
    expect(parsed[0].ingredients[0].optional).toBe(false);
    expect(parsed[0].tags).toEqual([]);
  });
  it.each([
    ['bad id', { id: 'Arroz Con Pollo' }],
    ['no steps', { steps: [] }],
    ['no ingredients', { ingredients: [] }],
    ['zero minutes', { minutes: 0 }],
    ['bad unit', { ingredients: [{ name: 'x', normalizedName: 'x', quantity: 1, unit: 'cup' }] }],
    [
      'unnormalized name',
      { ingredients: [{ name: 'x', normalizedName: 'Jamón', quantity: 1, unit: 'g' }] },
    ],
  ])('rejects %s', (_n, patch) => {
    const base = {
      id: 'a',
      name: 'A',
      minutes: 10,
      servings: 2,
      ingredients: [ing('x', 1, 'g')],
      steps: ['s'],
    };
    expect(recipesSchema.safeParse([{ ...base, ...patch }]).success).toBe(false);
  });
  it('rejects duplicate ids', () => {
    const r = recipe('a', [ing('x', 1, 'g')]);
    expect(recipesSchema.safeParse([r, r]).success).toBe(false);
  });
});

describe('matchRecipe', () => {
  const r = recipe('arroz', [
    ing('pollo', 500, 'g'),
    ing('arroz', 300, 'g'),
    ing('perejil', 1, 'ud', true),
  ]);
  it('is cookable when every required ingredient is present in enough quantity', () => {
    const m = matchRecipe(r, [stock('pollo', 0.6, 'kg'), stock('arroz', 1, 'kg')]);
    expect(m.canCook).toBe(true);
    expect(m.missingCount).toBe(0);
  });
  it('treats missing and short ingredients as missing, ignoring optional ones', () => {
    const m = matchRecipe(r, [stock('pollo', 200, 'g')]);
    expect(m.matches.map((x) => x.status)).toEqual(['short', 'missing', 'missing']);
    expect(m.missingCount).toBe(2);
    expect(m.canCook).toBe(false);
  });
  it('counts non-convertible units as present', () => {
    const m = matchRecipe(r, [stock('pollo', 1, 'ud'), stock('arroz', 1, 'kg')]);
    expect(m.canCook).toBe(true);
    expect(m.matches[0].available).toBeNull();
  });
  it('matches plural and singular names', () => {
    const m = matchRecipe(recipe('t', [ing('huevo', 2, 'ud')]), [stock('huevos', 6, 'ud')]);
    expect(m.canCook).toBe(true);
  });
  it('adds quantities across batches', () => {
    const m = matchRecipe(recipe('t', [ing('leche', 1, 'l')]), [
      stock('leche', 400, 'ml'),
      stock('leche', 0.7, 'l'),
    ]);
    expect(m.canCook).toBe(true);
  });
  it('ignores empty stock rows', () => {
    expect(matchRecipe(recipe('t', [ing('leche', 1, 'l')]), [stock('leche', 0, 'l')]).canCook).toBe(
      false,
    );
  });
});

describe('findRecipes', () => {
  const a = recipe('a', [ing('pollo', 1, 'ud')]);
  const b = recipe('b', [ing('pollo', 1, 'ud'), ing('arroz', 1, 'ud')]);
  const c = recipe('c', [ing('x', 1, 'ud'), ing('y', 1, 'ud'), ing('z', 1, 'ud')]);
  const s = [stock('pollo', 2, 'ud', '2026-03-12')];
  it('filters by mode', () => {
    expect(findRecipes([a, b, c], s, 'cookable').map((m) => m.recipe.id)).toEqual(['a']);
    expect(findRecipes([a, b, c], s, 'almost').map((m) => m.recipe.id)).toEqual(['b']);
    expect(findRecipes([a, b, c], s, 'all')).toHaveLength(3);
  });
  it('puts cookable first and then the soonest-expiring ingredients', () => {
    const early = recipe('early', [ing('leche', 1, 'l')]);
    const late = recipe('late', [ing('queso', 1, 'ud')]);
    const none = recipe('none', [ing('sal', 1, 'g')]);
    const out = findRecipes(
      [none, late, early],
      [
        stock('leche', 1, 'l', '2026-03-11'),
        stock('queso', 1, 'ud', '2026-03-20'),
        stock('sal', 1, 'g'),
      ],
      'cookable',
    );
    expect(out.map((m) => m.recipe.id)).toEqual(['early', 'late', 'none']);
  });
});

describe('planCook', () => {
  it('scales quantities to the servings, capped at what is available', () => {
    const m = matchRecipe(recipe('a', [ing('arroz', 300, 'g'), ing('leche', 1, 'l')]), [
      stock('arroz', 1, 'kg'),
      stock('leche', 500, 'ml'),
    ]);
    const lines = planCook(m, 8);
    expect(lines).toEqual([
      { name: 'arroz', quantity: 600, unit: 'g', needsAmount: false },
      { name: 'leche', quantity: 0.5, unit: 'l', needsAmount: false },
    ]);
  });
  it('asks for the amount when units cannot be compared', () => {
    const m = matchRecipe(recipe('a', [ing('pollo', 500, 'g')]), [stock('pollo', 1, 'ud')]);
    expect(planCook(m, 4)).toEqual([{ name: 'pollo', quantity: 1, unit: 'ud', needsAmount: true }]);
  });
  it('skips missing ingredients', () => {
    const m = matchRecipe(recipe('a', [ing('pollo', 500, 'g'), ing('sal', 1, 'g')]), [
      stock('pollo', 600, 'g'),
    ]);
    expect(planCook(m, 4).map((l) => l.name)).toEqual(['pollo']);
  });
});
