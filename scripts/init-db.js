import { getMigrations } from 'better-auth/db/migration';
import { getAuth, getPool } from '../lib/auth.js';
import { readPreviewState } from '../lib/preview-store.js';

try {
  const { runMigrations } = await getMigrations(getAuth().options);
  await runMigrations();
  const pool = getPool();
  await pool.query(`CREATE TABLE IF NOT EXISTS website_content (
    id integer PRIMARY KEY CHECK (id = 1),
    data jsonb NOT NULL,
    revision integer NOT NULL DEFAULT 1,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
  await pool.query('INSERT INTO website_content (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING', [JSON.stringify((await readPreviewState()).content)]);
  console.log('Database schema ready. Existing website content was preserved.');
  await pool.end();
} catch (error) {
  console.error('Database setup failed:', error.message);
  process.exitCode = 1;
  try { await getPool().end(); } catch {}
}
