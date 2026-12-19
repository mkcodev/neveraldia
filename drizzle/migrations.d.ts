// Types for the generated `migrations.js` (drizzle-kit does not emit them).
declare const migrations: {
  journal: {
    entries: { idx: number; version: string; when: number; tag: string; breakpoints: boolean }[];
  };
  migrations: Record<string, string>;
};
export default migrations;
