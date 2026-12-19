/**
 * @jest-environment node
 */
import { parseText } from '@/lib/parser';
import { listInventory } from '../inventory';
import { findOrCreateProduct } from '../products';
import { applyItems, ApplyError, previewItems, resolveProduct } from '../quick';
import { seedProducts } from '../seed';
import { addBatch, listLiveBatches, undoMany } from '../stock';
import { history } from '../../schema';
import { createTestDb, testContext } from '../../test-utils';

const TODAY = '2026-03-10';

function setup() {
  const db = createTestDb();
  const ctx = testContext();
  seedProducts(db, ctx);
  return { db, ctx };
}
const stockOf = (db: ReturnType<typeof setup>['db'], name: string) => {
  const p = resolveProduct(db, name)!;
  return listLiveBatches(db, p.id).reduce((s, b) => s + b.quantity, 0);
};

describe('resolveProduct', () => {
  it('matches singular and plural spellings and accents', () => {
    const { db } = setup();
    expect(resolveProduct(db, 'huevo')?.normalizedName).toBe('huevos');
    expect(resolveProduct(db, 'jamon serrano')?.name).toBe('Jamón serrano');
    expect(resolveProduct(db, 'zzzz nada')).toBeNull();
  });
});

describe('applyItems', () => {
  it('adds stock for "compré 6 huevos y 2 kilos de arroz"', () => {
    const { db, ctx } = setup();
    const { items } = parseText('compré 6 huevos y 2 kilos de arroz');
    applyItems(db, items, TODAY, ctx);
    expect(stockOf(db, 'huevo')).toBe(6);
    expect(stockOf(db, 'arroz')).toBe(2);
    expect(
      listInventory(db).find((e) => e.product.normalizedName === 'huevos')?.batch.expiresAt,
    ).toBe('2026-04-07');
  });
  it('creates unknown products when adding', () => {
    const { db, ctx } = setup();
    applyItems(db, parseText('compré 3 kiwis dorados raros').items, TODAY, ctx);
    expect(resolveProduct(db, 'kiwi dorado raro')?.name).toBe('Kiwi dorado raro');
  });
  it('consumes with FEFO and can be undone as a group', () => {
    const { db, ctx } = setup();
    const milk = resolveProduct(db, 'leche entera')!;
    addBatch(
      db,
      { productId: milk.id, quantity: 1, unit: 'l', zone: 'fridge', expiresAt: '2026-03-12' },
      ctx,
    );
    addBatch(
      db,
      { productId: milk.id, quantity: 1, unit: 'l', zone: 'fridge', expiresAt: '2026-03-20' },
      ctx,
    );
    const { historyIds } = applyItems(
      db,
      parseText('gasté 1.5 litros de leche entera').items,
      TODAY,
      ctx,
    );
    expect(stockOf(db, 'leche entera')).toBeCloseTo(0.5);
    undoMany(db, historyIds, ctx);
    expect(stockOf(db, 'leche entera')).toBeCloseTo(2);
  });
  it('is atomic: a failing item rolls back the earlier ones', () => {
    const { db, ctx } = setup();
    const before = db.select().from(history).all().length;
    const items = parseText('compré 6 huevos y gasté 3 kilos de arroz').items;
    expect(() => applyItems(db, items, TODAY, ctx)).toThrow(ApplyError);
    try {
      applyItems(db, items, TODAY, ctx);
    } catch (e) {
      expect(e).toMatchObject({ index: 1, problem: 'insufficient' });
    }
    expect(stockOf(db, 'huevo')).toBe(0);
    expect(db.select().from(history).all()).toHaveLength(before);
  });
  it('rejects consuming a product that does not exist', () => {
    const { db, ctx } = setup();
    expect(() => applyItems(db, parseText('tiré el unobtanio').items, TODAY, ctx)).toThrow(
      expect.objectContaining({ problem: 'unknown_product' }),
    );
  });
  it('freezes freezable stock into the freezer zone', () => {
    const { db, ctx } = setup();
    const chicken = resolveProduct(db, 'pechuga de pollo')!;
    addBatch(
      db,
      { productId: chicken.id, quantity: 800, unit: 'g', zone: 'fridge', expiresAt: '2026-03-12' },
      ctx,
    );
    applyItems(db, parseText('congela 500 g de pechuga de pollo').items, TODAY, ctx);
    const zones = listLiveBatches(db, chicken.id).map((b) => [b.zone, b.quantity]);
    expect(zones).toEqual(
      expect.arrayContaining([
        ['fridge', 300],
        ['freezer', 500],
      ]),
    );
  });
  it('refuses to freeze what is already frozen', () => {
    const { db, ctx } = setup();
    const peas = resolveProduct(db, 'guisantes congelados')!;
    addBatch(db, { productId: peas.id, quantity: 500, unit: 'g', zone: 'freezer' }, ctx);
    expect(() =>
      applyItems(db, parseText('congela guisantes congelados').items, TODAY, ctx),
    ).toThrow(expect.objectContaining({ problem: 'insufficient' }));
  });
});

describe('previewItems', () => {
  it('flags problems without touching stock', () => {
    const { db, ctx } = setup();
    const egg = findOrCreateProduct(db, { name: 'Huevos' }, ctx);
    addBatch(db, { productId: egg.id, quantity: 2, unit: 'ud', zone: 'fridge' }, ctx);
    const { items } = parseText('compré leche, gasté 5 huevos, tiré el unobtanio y gasté 1 huevo');
    expect(previewItems(db, items)).toEqual([null, 'insufficient', 'unknown_product', null]);
    expect(stockOf(db, 'huevo')).toBe(2);
  });
});
