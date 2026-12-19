/**
 * @jest-environment node
 */
import { BackupError, exportBackup, exportBackupJson, importBackup, parseBackup } from '../backup';
import { findOrCreateProduct } from '../products';
import { cookRecipe } from '../recipes';
import { seedProducts } from '../seed';
import { setSetting } from '../settings';
import { addShoppingItem, setMinStock } from '../shopping';
import { addBatch, consumeBatch } from '../stock';
import { createTestDb, testContext } from '../../test-utils';

const settingNames = (db: ReturnType<typeof createTestDb>) =>
  exportBackup(db).data.settings.map(({ key: name }) => name);

function populated() {
  const db = createTestDb();
  const ctx = testContext();
  seedProducts(db, ctx);
  const milk = findOrCreateProduct(db, { name: 'Leche entera' }, ctx);
  const rice = findOrCreateProduct(db, { name: 'Arroz' }, ctx);
  setMinStock(db, milk.id, 2, ctx);
  const { batchId } = addBatch(
    db,
    {
      productId: milk.id,
      quantity: 2,
      unit: 'l',
      zone: 'fridge',
      expiresAt: '2026-03-20',
      unitPrice: 1.1,
    },
    ctx,
  );
  addBatch(db, { productId: rice.id, quantity: 1, unit: 'kg', zone: 'pantry' }, ctx);
  consumeBatch(db, { batchId, quantity: 0.5, action: 'consumed' }, ctx);
  addShoppingItem(db, { name: 'Pan', quantity: 1, unit: 'ud' }, ctx);
  cookRecipe(
    db,
    { id: 'r', name: 'R' },
    2,
    [{ name: 'arroz', quantity: 0.2, unit: 'kg' }],
    '2026-03-10',
    ctx,
  );
  setSetting(db, 'notify_advance_days', '3', ctx);
  setSetting(db, 'device_id', 'device-secret-id', ctx);
  setSetting(db, 'ai_calls:2026-03-10', '4', ctx);
  return { db, ctx };
}

describe('backup', () => {
  it('round-trips to an identical state', () => {
    const { db } = populated();
    const json = exportBackupJson(db);
    const fresh = createTestDb();
    const { rows } = importBackup(fresh, json);
    expect(rows).toBeGreaterThan(200);
    expect(exportBackup(fresh).data).toEqual(exportBackup(db).data);
  });

  it('does not export install-only settings', () => {
    const { db } = populated();
    expect(settingNames(db).sort()).toEqual(['notify_advance_days', 'products_seed_version']);
    expect(JSON.stringify(exportBackup(db))).not.toContain('device-secret-id');
  });

  it('keeps the local device id when restoring', () => {
    const { db } = populated();
    const json = exportBackupJson(db);
    const other = createTestDb();
    setSetting(other, 'device_id', 'my-device-1');
    importBackup(other, json);
    const raw = (
      other as unknown as { $client: { prepare: (q: string) => { get: () => { value: string } } } }
    ).$client;
    expect(raw.prepare("SELECT value FROM settings WHERE key = 'device_id'").get().value).toBe(
      'my-device-1',
    );
    expect(settingNames(other)).not.toContain('device_id');
  });

  it('overwrites existing data on import', () => {
    const { db } = populated();
    const json = exportBackupJson(db);
    const target = createTestDb();
    const ctx = testContext(5);
    const p = findOrCreateProduct(target, { name: 'Solo local' }, ctx);
    addBatch(target, { productId: p.id, quantity: 1, unit: 'ud', zone: 'fridge' }, ctx);
    importBackup(target, json);
    expect(exportBackup(target).data.products.some(({ name }) => name === 'Solo local')).toBe(
      false,
    );
  });

  it.each([
    ['not json', 'nope', 'invalid_json'],
    ['wrong app', JSON.stringify({ app: 'x', version: 1 }), 'invalid_format'],
    ['future version', JSON.stringify({ app: 'neveraldia', version: 99 }), 'unsupported_version'],
    [
      'missing data',
      JSON.stringify({ app: 'neveraldia', version: 1, exportedAt: 1, data: {} }),
      'invalid_format',
    ],
  ])('rejects %s without touching the database', (_n, text, kind) => {
    const { db } = populated();
    const before = exportBackup(db).data;
    expect(() => importBackup(db, text)).toThrow(BackupError);
    expect(() => parseBackup(text)).toThrow(expect.objectContaining({ kind }));
    expect(exportBackup(db).data).toEqual(before);
  });

  it('rolls back completely when a row cannot be inserted', () => {
    const { db } = populated();
    const before = exportBackup(db).data;
    const backup = exportBackup(db);
    backup.data.products.push({ ...backup.data.products[0] });
    expect(() => importBackup(db, JSON.stringify(backup))).toThrow();
    expect(exportBackup(db).data).toEqual(before);
  });
});
