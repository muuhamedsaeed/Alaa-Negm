import { getMigrations } from 'better-auth/db/migration';
import { getAuth, getPool } from '../lib/auth.js';
import { readPreviewState } from '../lib/preview-store.js';
import { initializePostgresStore } from '../lib/postgres-store.js';

let pool;
try {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL to the PostgreSQL database before running db:init.');
  const auth = getAuth();
  pool = getPool();
  const result = await initializePostgresStore(pool, await readPreviewState());
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();
  console.log(result.created
    ? `PostgreSQL gallery tables created and local content copied (revision ${result.revision}). The SQLite file was kept as a backup.`
    : `PostgreSQL gallery already initialized (revision ${result.revision}); existing gallery content was preserved.`);
} catch (error) {
  console.error('Database setup failed:', error.message);
  process.exitCode = 1;
} finally {
  if (pool) await pool.end();
}
