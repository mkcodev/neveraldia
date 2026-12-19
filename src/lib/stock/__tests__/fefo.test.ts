import { planConsume, sortFefo, totalStock, type BatchLike } from '../fefo';

const b = (
  id: string,
  quantity: number,
  expiresAt: string | null,
  createdAt = 1,
  unit: BatchLike['unit'] = 'ud',
): BatchLike => ({
  id,
  quantity,
  unit,
  expiresAt,
  createdAt,
});

describe('sortFefo', () => {
  it('orders by expiry, no-expiry last, ties by age', () => {
    const sorted = sortFefo([
      b('c', 1, null),
      b('b', 1, '2026-01-10', 2),
      b('a', 1, '2026-01-05'),
      b('d', 1, '2026-01-10', 1),
    ]);
    expect(sorted.map((x) => x.id)).toEqual(['a', 'd', 'b', 'c']);
  });
  it('does not mutate the input', () => {
    const input = [b('b', 1, '2026-02-01'), b('a', 1, '2026-01-01')];
    sortFefo(input);
    expect(input[0].id).toBe('b');
  });
});

describe('totalStock', () => {
  it('sums convertible batches and ignores the rest', () => {
    expect(
      totalStock(
        [b('a', 500, null, 1, 'g'), b('b', 1, null, 1, 'kg'), b('c', 3, null, 1, 'ud')],
        'g',
      ),
    ).toBe(1500);
  });
});

describe('planConsume', () => {
  it('takes from the batch that expires first', () => {
    const plan = planConsume([b('late', 4, '2026-03-01'), b('soon', 4, '2026-01-01')], 3, 'ud');
    expect(plan.steps).toEqual([{ batchId: 'soon', taken: 3, remaining: 1 }]);
    expect(plan.shortfall).toBe(0);
  });
  it('spans several batches and empties the earliest', () => {
    const plan = planConsume([b('a', 2, '2026-01-01'), b('b', 5, '2026-02-01')], 4, 'ud');
    expect(plan.steps).toEqual([
      { batchId: 'a', taken: 2, remaining: 0 },
      { batchId: 'b', taken: 2, remaining: 3 },
    ]);
  });
  it('reports the shortfall when asking for more than there is', () => {
    const plan = planConsume([b('a', 2, null)], 5, 'ud');
    expect(plan.steps).toEqual([{ batchId: 'a', taken: 2, remaining: 0 }]);
    expect(plan.shortfall).toBe(3);
  });
  it('converts units across batches', () => {
    const plan = planConsume([b('a', 1, null, 1, 'kg')], 250, 'g');
    expect(plan.steps).toEqual([{ batchId: 'a', taken: 0.25, remaining: 0.75 }]);
  });
  it('skips non-convertible batches and reports full shortfall', () => {
    const plan = planConsume([b('a', 3, null)], 100, 'g');
    expect(plan.steps).toEqual([]);
    expect(plan.shortfall).toBe(100);
  });
  it('does nothing for zero or negative amounts', () => {
    expect(planConsume([b('a', 3, null)], 0, 'ud')).toEqual({ steps: [], shortfall: 0 });
  });
});
