import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/** Any synchronous Drizzle SQLite database (expo-sqlite in the app, better-sqlite3 in tests). */
export type AppDb = BaseSQLiteDatabase<'sync', { changes: number }, typeof schema>;
