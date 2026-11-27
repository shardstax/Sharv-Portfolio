import 'server-only';
import postgres from 'postgres';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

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
const globalForDb = globalThis as unknown as { portfolioSql?: Sql; portfolioMigrated?: Promise<void> };

export const sql: Sql =
  globalForDb.portfolioSql ??
  postgres(connectionOptions(), {
    max: Number(process.env.DATABASE_POOL_SIZE || 5),
    idle_timeout: 30,
    connect_timeout: 10,
    onnotice: () => {},
  });
globalForDb.portfolioSql = sql;

const MIGRATIONS_DIR = join(process.cwd(), 'src', 'server', 'migrations');

/** Applies pending migrations once per process, in order, inside one transaction guarded by an advisory lock. */
export function migrate(): Promise<void> {
  globalForDb.portfolioMigrated ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS app_migration (version INTEGER PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
    await sql.begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(727274)`;
      const applied = new Set(
        (await tx`SELECT version FROM app_migration`).map((row) => row.version as number),
      );
      const files = readdirSync(MIGRATIONS_DIR)
        .filter((name) => /^\d{4}_.+\.sql$/.test(name))
        .sort();
      for (const file of files) {
        const version = Number(file.slice(0, 4));
        if (applied.has(version)) continue;
        await tx.unsafe(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
        await tx`INSERT INTO app_migration(version) VALUES (${version}) ON CONFLICT DO NOTHING`;
      }
    });
  })().catch((error) => {
    globalForDb.portfolioMigrated = undefined;
    throw error;
  });
  return globalForDb.portfolioMigrated;
}
