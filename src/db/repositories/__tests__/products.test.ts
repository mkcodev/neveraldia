/**
 * @jest-environment node
 */
import {
  attachBarcode,
  findOrCreateProduct,
  findProductByBarcode,
  searchProducts,
} from '../products';
import { addBatch } from '../stock';
import { listInventory } from '../inventory';
import { seedProducts } from '../seed';
import { createTestDb, testContext } from '../../test-utils';

describe('searchProducts', () => {
  it('ranks prefix matches before contains matches', () => {
    const db = createTestDb();
    seedProducts(db, testContext());
    const names = searchProducts(db, 'leche').map((p) => p.normalizedName);
    expect(names.length).toBeGreaterThan(1);
    expect(names.slice(0, 3).every((n) => n.startsWith('leche'))).toBe(true);
  });
  it('is accent- and case-insensitive', () => {
    const db = createTestDb();
    seedProducts(db, testContext());
    expect(searchProducts(db, 'JAMON').map((p) => p.name)).toContain('Jamón serrano');
  });
  it('treats punctuation-only queries like an empty one', () => {
    const db = createTestDb();
    seedProducts(db, testContext());
    expect(searchProducts(db, '%')).toEqual(searchProducts(db, ''));
  });
  it('returns frequent products for an empty query', () => {
    const db = createTestDb();
    const ctx = testContext();
    seedProducts(db, ctx);
    const egg = findOrCreateProduct(db, { name: 'Huevos' }, ctx);
    addBatch(db, { productId: egg.id, quantity: 6, unit: 'ud', zone: 'fridge' }, ctx);
    expect(searchProducts(db, '')[0].id).toBe(egg.id);
  });
});

describe('findOrCreateProduct', () => {
  it('reuses an existing product by normalized name', () => {
    const db = createTestDb();
    const ctx = testContext();
    const a = findOrCreateProduct(db, { name: 'Salsa Especial' }, ctx);
    const b = findOrCreateProduct(db, { name: '  salsa   especial ' }, ctx);
    expect(b.id).toBe(a.id);
  });
  it('rejects empty names', () => {
    expect(() => findOrCreateProduct(createTestDb(), { name: '  ' })).toThrow('required');
  });
});

describe('listInventory', () => {
  it('filters by zone, category and search, soonest expiry first', () => {
    const db = createTestDb();
    const ctx = testContext();
    const milk = findOrCreateProduct(db, { name: 'Leche', category: 'dairy' }, ctx);
    const ham = findOrCreateProduct(db, { name: 'Jamón', category: 'meat' }, ctx);
    addBatch(
      db,
      { productId: milk.id, quantity: 1, unit: 'l', zone: 'fridge', expiresAt: '2026-02-01' },
      ctx,
    );
    addBatch(
      db,
      { productId: ham.id, quantity: 100, unit: 'g', zone: 'fridge', expiresAt: '2026-01-05' },
      ctx,
    );
    addBatch(db, { productId: milk.id, quantity: 1, unit: 'l', zone: 'pantry' }, ctx);
    expect(listInventory(db).map((e) => e.product.name)).toEqual(['Jamón', 'Leche', 'Leche']);
    expect(listInventory(db, { zone: 'pantry' })).toHaveLength(1);
    expect(listInventory(db, { category: 'meat' }).map((e) => e.product.name)).toEqual(['Jamón']);
    expect(listInventory(db, { search: 'LECHE' })).toHaveLength(2);
  });
});

describe('barcodes', () => {
  it('stores the barcode on create and finds the product by it', () => {
    const db = createTestDb();
    const p = findOrCreateProduct(db, { name: 'Nutella', barcode: '3017620422003' }, testContext());
    expect(findProductByBarcode(db, '3017620422003')?.id).toBe(p.id);
    expect(findProductByBarcode(db, '5449000000996')).toBeNull();
  });
  it('attaches a barcode to an existing product without one', () => {
    const db = createTestDb();
    const ctx = testContext();
    const p = findOrCreateProduct(db, { name: 'Leche' }, ctx);
    findOrCreateProduct(db, { name: 'leche', barcode: '5449000000996' }, ctx);
    expect(findProductByBarcode(db, '5449000000996')?.id).toBe(p.id);
  });
  it('never steals a barcode from another product', () => {
    const db = createTestDb();
    const ctx = testContext();
    const a = findOrCreateProduct(db, { name: 'A', barcode: '3017620422003' }, ctx);
    const b = findOrCreateProduct(db, { name: 'B' }, ctx);
    expect(attachBarcode(db, b.id, '3017620422003', ctx)).toBe(false);
    expect(findProductByBarcode(db, '3017620422003')?.id).toBe(a.id);
    const c = findOrCreateProduct(db, { name: 'C', barcode: '3017620422003' }, ctx);
    expect(c.barcode).toBeNull();
  });
});
