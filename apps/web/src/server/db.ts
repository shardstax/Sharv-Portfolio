import 'server-only';
import postgres from 'postgres';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

/** DATABASE_URL (postgres://…); DATABASE_USER / DATABASE_PASSWORD override its credentials so passwords never need URL-escaping. */
function connectionOptions() {
  const raw = process.env.DATABASE_URL || 'postgres://localhost:5432/portfolio';
  const url = new URL(raw.replace(/^postgresql:/, 'postgres:'));
  if (process.env.DATABASE_USER) url.username = encodeURIComponent(process.env.DATABASE_USER);
  if (process.env.DATABASE_PASSWORD) url.password = encodeURIComponent(process.env.DATABASE_PASSWORD);
  return url.toString();
}

type Sql = postgres.Sql<Record<string, never>>;
/** A transaction handle; it can do everything sql can, plus savepoints. */
export type TxSql = postgres.TransactionSql<Record<string, never>>;
const globalForDb = globalThis as unknown as {portfolioSql?: Sql; portfolioMigrated?: Promise<void>};

export const sql: Sql = globalForDb.portfolioSql ?? postgres(connectionOptions(), {
  max: Number(process.env.DATABASE_POOL_SIZE || 5),
  idle_timeout: 30,
  connect_timeout: 10,
  onnotice: () => {},
});
globalForDb.portfolioSql = sql;

const MIGRATIONS_DIR = join(process.cwd(), 'src', 'server', 'migrations');

/**
 * Applies pending migrations once per process. Databases created before this migration runner
 * existed carry an older history table; versions recorded there are treated as applied.
 */
export function migrate(): Promise<void> {
  globalForDb.portfolioMigrated ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS app_migration (version INTEGER PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
    await sql.begin(async tx => {
      await tx`SELECT pg_advisory_xact_lock(727274)`;
      const [{count}] = await tx`SELECT count(*)::int AS count FROM app_migration`;
      if (count === 0) {
        const [{legacy}] = await tx`SELECT to_regclass('public.flyway_schema_history') IS NOT NULL AS legacy`;
        if (legacy) {
          await tx`INSERT INTO app_migration(version) SELECT DISTINCT version::int FROM flyway_schema_history WHERE success AND version ~ '^[0-9]+$' ON CONFLICT DO NOTHING`;
        }
      }
      const applied = new Set((await tx`SELECT version FROM app_migration`).map(row => row.version as number));
      const files = readdirSync(MIGRATIONS_DIR).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort();
      for (const file of files) {
        const version = Number(file.slice(0, 4));
        if (applied.has(version)) continue;
        // The baseline (0010) creates everything versions 1-10 created.
        if (version === 10 && [...applied].some(v => v >= 1 && v <= 10)) continue;
        await tx.unsafe(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
        const versions = version === 10 ? Array.from({length: 10}, (_, i) => i + 1) : [version];
        for (const v of versions) await tx`INSERT INTO app_migration(version) VALUES (${v}) ON CONFLICT DO NOTHING`;
      }
    });
  })().catch(error => {
    globalForDb.portfolioMigrated = undefined;
    throw error;
  });
  return globalForDb.portfolioMigrated;
}
