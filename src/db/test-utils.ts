import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import * as schema from './schema';
import type { AppDb } from './types';
import type { RepoContext } from './repositories/context';

export function createTestDb(): AppDb {
  const db = drizzle(new Database(':memory:'), { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '../../drizzle') });
  return db as unknown as AppDb;
}

export function testContext(start = 1_700_000_000_000): RepoContext {
  let t = start;
  let n = 0;
  return { now: () => (t += 1000), uuid: () => `id-${++n}` };
}
