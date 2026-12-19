import { eq } from 'drizzle-orm';

import { backupSchema, BACKUP_VERSION, type Backup } from '@/lib/backup/schema';
import { cookedRecipes, history, products, settings, shoppingItems, stockBatches } from '../schema';
import type { AppDb } from '../types';
import { defaultContext, type RepoContext } from './context';

/** Settings that belong to the install, not to the user's data: never exported or overwritten. */
const LOCAL_ONLY = ['device_id'];
const isLocalOnly = (name: string) => LOCAL_ONLY.includes(name) || name.startsWith('ai_calls:');

export class BackupError extends Error {
  constructor(readonly kind: 'invalid_json' | 'invalid_format' | 'unsupported_version') {
    super(kind);
  }
}

/** Everything the user owns (including soft-deleted rows, so history stays consistent). */
export function exportBackup(db: AppDb, ctx: RepoContext = defaultContext): Backup {
  return {
    app: 'neveraldia',
    version: BACKUP_VERSION,
    exportedAt: ctx.now(),
    data: {
      products: db.select().from(products).all(),
      stockBatches: db.select().from(stockBatches).all(),
      history: db.select().from(history).all(),
      shoppingItems: db.select().from(shoppingItems).all(),
      cookedRecipes: db.select().from(cookedRecipes).all(),
      settings: db
        .select()
        .from(settings)
        .all()
        .filter((row) => !isLocalOnly(row.key)),
    },
  };
}

export function exportBackupJson(db: AppDb, ctx?: RepoContext): string {
  return JSON.stringify(exportBackup(db, ctx));
}

/** Parses and validates a backup without touching the database. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('invalid_json');
  }
  const parsed = backupSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const version = (raw as { version?: unknown } | null)?.version;
  if (typeof version === 'number' && version !== BACKUP_VERSION) {
    throw new BackupError('unsupported_version');
  }
  throw new BackupError('invalid_format');
}

const chunk = <T>(rows: T[], size = 50) =>
  Array.from({ length: Math.ceil(rows.length / size) }, (_, i) =>
    rows.slice(i * size, (i + 1) * size),
  );

/**
 * Replaces the user's data with the backup, atomically: either everything is restored or the
 * current data stays untouched. Install-only settings (device id, AI counters) are preserved.
 */
export function importBackup(db: AppDb, text: string): { rows: number } {
  const { data } = parseBackup(text);
  return db.transaction((tx) => {
    tx.delete(history).run();
    tx.delete(stockBatches).run();
    tx.delete(shoppingItems).run();
    tx.delete(cookedRecipes).run();
    tx.delete(products).run();
    for (const row of tx.select().from(settings).all()) {
      if (isLocalOnly(row.key)) continue;
      tx.delete(settings).where(eq(settings.key, row.key)).run();
    }
    // Insert in chunks to stay below SQLite's variable limit.
    for (const rows of chunk(data.products)) tx.insert(products).values(rows).run();
    for (const rows of chunk(data.stockBatches)) tx.insert(stockBatches).values(rows).run();
    for (const rows of chunk(data.history)) tx.insert(history).values(rows).run();
    for (const rows of chunk(data.shoppingItems)) tx.insert(shoppingItems).values(rows).run();
    for (const rows of chunk(data.cookedRecipes)) tx.insert(cookedRecipes).values(rows).run();
    const restorable = data.settings.filter((row) => !isLocalOnly(row.key));
    for (const rows of chunk(restorable)) tx.insert(settings).values(rows).run();
    return {
      rows:
        data.products.length +
        data.stockBatches.length +
        data.history.length +
        data.shoppingItems.length +
        data.cookedRecipes.length +
        restorable.length,
    };
  });
}
