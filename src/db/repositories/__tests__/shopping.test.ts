/**
 * @jest-environment node
 */
import { findOrCreateProduct } from '../products';
import {
  addShoppingItem,
  clearChecked,
  listShopping,
  lowStockCandidates,
  moveToInventory,
  removeShoppingItem,
  setChecked,
  setMinStock,
  ShoppingError,
  syncMinStockItems,
} from '../shopping';
import { addBatch, listLiveBatches, undoMany } from '../stock';
import { seedProducts } from '../seed';
import { createTestDb, testContext } from '../../test-utils';

const TODAY = '2026-03-10';

describe('shopping list', () => {
  it('adds items, dedupes pending ones by normalized name and validates input', () => {
    const db = createTestDb();
    const ctx = testContext();
    const a = addShoppingItem(db, { name: 'Leche' }, ctx);
    const b = addShoppingItem(db, { name: '  leche ' }, ctx);
    expect(a.created).toBe(true);
    expect(b).toEqual({ item: a.item, created: false });
    expect(() => addShoppingItem(db, { name: ' ' }, ctx)).toThrow(ShoppingError);
    expect(() => addShoppingItem(db, { name: 'x', quantity: 0 }, ctx)).toThrow(ShoppingError);
    expect(listShopping(db)).toHaveLength(1);
  });
  it('allows the same name again once the previous one is checked', () => {
    const db = createTestDb();
    const ctx = testContext();
    const { item } = addShoppingItem(db, { name: 'Pan' }, ctx);
    setChecked(db, item.id, true, ctx);
    expect(addShoppingItem(db, { name: 'Pan' }, ctx).created).toBe(true);
  });
  it('lists pending before checked, and removes softly', () => {
    const db = createTestDb();
    const ctx = testContext();
    const a = addShoppingItem(db, { name: 'A' }, ctx).item;
    const b = addShoppingItem(db, { name: 'B' }, ctx).item;
    setChecked(db, a.id, true, ctx);
    expect(listShopping(db).map((i) => i.name)).toEqual(['B', 'A']);
    removeShoppingItem(db, b.id, ctx);
    clearChecked(db, ctx);
    expect(listShopping(db)).toEqual([]);
  });
});

describe('minimum stock sync', () => {
  function setup() {
    const db = createTestDb();
    const ctx = testContext();
    seedProducts(db, ctx);
    const milk = findOrCreateProduct(db, { name: 'Leche entera' }, ctx);
    setMinStock(db, milk.id, 2, ctx);
    return { db, ctx, milk };
  }
  it('adds a missing-stock item once and keeps it stable on repeat', () => {
    const { db, ctx } = setup();
    expect(syncMinStockItems(db, ctx)).toEqual({ added: 1 });
    expect(syncMinStockItems(db, ctx)).toEqual({ added: 0 });
    expect(listShopping(db)[0]).toMatchObject({
      normalizedName: 'leche entera',
      source: 'min_stock',
      quantity: 2,
      unit: 'l',
    });
  });
  it('removes the automatic item when stock recovers, but keeps manual ones', () => {
    const { db, ctx, milk } = setup();
    syncMinStockItems(db, ctx);
    addShoppingItem(db, { name: 'Pan' }, ctx);
    addBatch(db, { productId: milk.id, quantity: 3, unit: 'l', zone: 'fridge' }, ctx);
    syncMinStockItems(db, ctx);
    expect(listShopping(db).map((i) => i.name)).toEqual(['Pan']);
  });
  it('does not duplicate an item the user already added by hand', () => {
    const { db, ctx } = setup();
    addShoppingItem(db, { name: 'leche entera' }, ctx);
    expect(syncMinStockItems(db, ctx)).toEqual({ added: 0 });
    expect(listShopping(db)).toHaveLength(1);
  });
  it('validates the minimum and lists low-stock candidates', () => {
    const { db, ctx, milk } = setup();
    expect(() => setMinStock(db, milk.id, 0, ctx)).toThrow(ShoppingError);
    expect(lowStockCandidates(db)).toHaveLength(1);
    setMinStock(db, milk.id, null, ctx);
    expect(lowStockCandidates(db)).toEqual([]);
  });
});

describe('moveToInventory', () => {
  it('removes the item from the list, creates stock with price per unit and can be undone', () => {
    const db = createTestDb();
    const ctx = testContext();
    seedProducts(db, ctx);
    const { item } = addShoppingItem(db, { name: 'Huevos', quantity: 12, unit: 'ud' }, ctx);
    const { productId, historyIds } = moveToInventory(db, item.id, TODAY, { price: 3.6 }, ctx);
    const batch = listLiveBatches(db, productId)[0];
    expect(batch).toMatchObject({
      quantity: 12,
      unit: 'ud',
      source: 'shopping',
      expiresAt: '2026-04-07',
    });
    expect(batch.unitPrice).toBeCloseTo(0.3);
    expect(listShopping(db)).toEqual([]);
    undoMany(db, historyIds, ctx);
    expect(listLiveBatches(db, productId)).toEqual([]);
  });
  it('creates unknown products and defaults to 1 unit', () => {
    const db = createTestDb();
    const ctx = testContext();
    const { item } = addShoppingItem(db, { name: 'Kombucha' }, ctx);
    const { productId } = moveToInventory(db, item.id, TODAY, {}, ctx);
    expect(listLiveBatches(db, productId)[0]).toMatchObject({ quantity: 1, unit: 'ud' });
  });
  it('rejects unknown items and changes nothing', () => {
    const db = createTestDb();
    expect(() => moveToInventory(db, 'nope', TODAY)).toThrow(ShoppingError);
  });
});
