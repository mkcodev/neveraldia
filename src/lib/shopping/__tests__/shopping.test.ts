import {
  boughtQuantity,
  dedupeCandidates,
  minStockCandidates,
  newCandidates,
  type ShoppingCandidate,
} from '..';

const batch = (id: string, quantity: number, unit: 'ud' | 'g' | 'kg' | 'l' | 'ml') => ({
  id,
  quantity,
  unit,
  expiresAt: null,
  createdAt: 1,
});
const product = {
  id: 'p1',
  name: 'Leche',
  normalizedName: 'leche',
  minStock: 2,
  unit: 'l' as const,
};
const cand = (normalizedName: string, source: ShoppingCandidate['source']): ShoppingCandidate => ({
  name: normalizedName,
  normalizedName,
  productId: null,
  quantity: 1,
  unit: 'ud',
  source,
  reason: null,
  recipeId: null,
});

describe('minStockCandidates', () => {
  it('asks for the difference when stock is below the minimum', () => {
    const out = minStockCandidates([product], new Map([['p1', [batch('a', 500, 'ml')]]]));
    expect(out).toEqual([
      expect.objectContaining({
        normalizedName: 'leche',
        quantity: 1.5,
        unit: 'l',
        source: 'min_stock',
      }),
    ]);
  });
  it('asks for the whole minimum when there is no stock', () => {
    expect(minStockCandidates([product], new Map())[0].quantity).toBe(2);
  });
  it('skips products at or above the minimum, and products without a minimum', () => {
    expect(minStockCandidates([product], new Map([['p1', [batch('a', 2, 'l')]]]))).toEqual([]);
    expect(minStockCandidates([{ ...product, minStock: 0 }], new Map())).toEqual([]);
  });
  it('ignores batches in units that cannot be compared', () => {
    expect(
      minStockCandidates([product], new Map([['p1', [batch('a', 5, 'ud')]]]))[0].quantity,
    ).toBe(2);
  });
});

describe('dedupe', () => {
  it('keeps the first candidate per name', () => {
    const out = dedupeCandidates([
      cand('leche', 'min_stock'),
      cand('leche', 'reverse'),
      cand('pan', 'reverse'),
    ]);
    expect(out.map((c) => [c.normalizedName, c.source])).toEqual([
      ['leche', 'min_stock'],
      ['pan', 'reverse'],
    ]);
  });
  it('drops candidates already on the list', () => {
    expect(
      newCandidates(
        [{ normalizedName: 'leche' }],
        [cand('leche', 'reverse'), cand('pan', 'reverse')],
      ).map((c) => c.normalizedName),
    ).toEqual(['pan']);
  });
});

describe('boughtQuantity', () => {
  it('defaults to 1 of the product unit', () => {
    expect(boughtQuantity(null, null, 'ud')).toEqual({ quantity: 1, unit: 'ud' });
  });
  it('converts compatible units and keeps incompatible ones as bought', () => {
    expect(boughtQuantity(500, 'g', 'kg')).toEqual({ quantity: 0.5, unit: 'kg' });
    expect(boughtQuantity(2, 'ud', 'g')).toEqual({ quantity: 2, unit: 'ud' });
  });
});
