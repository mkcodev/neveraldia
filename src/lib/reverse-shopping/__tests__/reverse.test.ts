import type { StockEntry } from '@/lib/recipes/match';
import type { Recipe } from '@/lib/recipes/schema';
import { recipeScore, suggestPurchases } from '..';
import { matchRecipe } from '@/lib/recipes/match';

const ing = (name: string, quantity = 1, unit: 'ud' | 'g' = 'ud', optional = false) => ({
  name,
  normalizedName: name,
  quantity,
  unit,
  optional,
});
const recipe = (id: string, ingredients: ReturnType<typeof ing>[], minutes = 30): Recipe => ({
  id,
  name: id.replace(/-/g, ' '),
  minutes,
  servings: 4,
  ingredients,
  steps: ['x'],
  tags: [],
});
const have = (normalizedName: string, expiresAt: string | null = null): StockEntry => ({
  normalizedName,
  quantity: 5,
  unit: 'ud',
  expiresAt,
});
const today = '2026-03-10';

describe('suggestPurchases', () => {
  const arroz = recipe('arroz-con-pollo', [ing('pollo'), ing('arroz'), ing('pimiento')]);
  const tortilla = recipe('tortilla', [ing('huevo'), ing('patata'), ing('cebolla')]);

  it('suggests the missing ingredient with its reason', () => {
    const r = suggestPurchases([arroz], [have('pollo'), have('arroz')], { today });
    expect(r.suggestions).toHaveLength(1);
    expect(r.suggestions[0]).toMatchObject({ name: 'pimiento', reason: 'para arroz con pollo' });
    expect(r.alreadyHave).toEqual(['arroz', 'pollo']);
  });
  it('ignores recipes that are already cookable and ones too far away', () => {
    const far = recipe('far', [ing('a'), ing('b'), ing('c'), ing('d')]);
    const cookable = recipe('ok', [ing('pollo')]);
    expect(suggestPurchases([far, cookable], [have('pollo')], { today })).toEqual({
      suggestions: [],
      alreadyHave: [],
    });
  });
  it('merges a common ingredient across recipes and lists every recipe', () => {
    const a = recipe('a', [ing('pollo'), ing('limon')]);
    const b = recipe('b', [ing('pescado'), ing('limon')]);
    const r = suggestPurchases([a, b], [have('pollo'), have('pescado')], { today });
    expect(r.suggestions).toHaveLength(1);
    expect(r.suggestions[0].recipes.map((x) => x.id).sort()).toEqual(['a', 'b']);
    expect(r.suggestions[0].reason).toBe('para a y b');
  });
  it('prioritizes recipes that use food expiring soon', () => {
    const urgent = recipe('urgente', [ing('leche'), ing('canela')]);
    const calm = recipe('tranquila', [ing('arroz'), ing('azafran')]);
    const r = suggestPurchases(
      [calm, urgent],
      [have('leche', '2026-03-11'), have('arroz', '2026-04-30')],
      { today },
    );
    expect(r.suggestions.map((s) => s.name)).toEqual(['canela', 'azafran']);
  });
  it('prefers recipes closer to cookable', () => {
    const one = recipe('uno', [ing('pollo'), ing('sal')]);
    const three = recipe('tres', [ing('x'), ing('y'), ing('z')]);
    const r = suggestPurchases([three, one], [have('pollo')], { today });
    expect(r.suggestions[0].name).toBe('sal');
  });
  it('does not suggest optional ingredients or ones that are in stock', () => {
    const r = suggestPurchases(
      [recipe('r', [ing('pollo'), ing('sal'), ing('perejil', 1, 'ud', true)])],
      [have('pollo')],
      { today },
    );
    expect(r.suggestions.map((s) => s.name)).toEqual(['sal']);
  });
  it('treats short quantities as missing and respects the limit', () => {
    const r = suggestPurchases(
      [recipe('r', [ing('arroz', 500, 'g'), ing('b'), ing('c'), ing('d')])],
      [{ normalizedName: 'arroz', quantity: 100, unit: 'g', expiresAt: null }, have('d')],
      { today, limit: 2 },
    );
    expect(r.suggestions).toHaveLength(2);
    expect(r.suggestions.map((s) => s.name)).toContain('arroz');
  });
  it('returns nothing without recipes or stock matches', () => {
    expect(suggestPurchases([], [have('a')], { today })).toEqual({
      suggestions: [],
      alreadyHave: [],
    });
    expect(suggestPurchases([tortilla], [], { today, maxMissing: 2 })).toEqual({
      suggestions: [],
      alreadyHave: [],
    });
  });
  it('scores closeness and expiry', () => {
    const m1 = matchRecipe(recipe('a', [ing('x'), ing('y')]), [have('x', '2026-03-11')]);
    const m2 = matchRecipe(recipe('b', [ing('x'), ing('y')]), [have('x', '2026-04-30')]);
    expect(recipeScore(m1, today, 3)).toBeGreaterThan(recipeScore(m2, today, 3));
  });
});
