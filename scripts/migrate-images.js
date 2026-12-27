import { readFile } from 'node:fs/promises';
import { getPool } from '../lib/auth.js';

let pool;
let client;
try {
  pool = getPool();
  client = await pool.connect();
  await client.query('BEGIN');
  const gallery = await client.query("SELECT to_regclass('gallery.site_settings') AS settings");
  if (!gallery.rows[0].settings) throw new Error('The gallery database must be initialized first.');
  await client.query(await readFile(new URL('../database/migrations/001_images.sql', import.meta.url), 'utf8'));
  await client.query('COMMIT');
  console.log('PostgreSQL image storage is ready.');
} catch (error) {
  if (client) await client.query('ROLLBACK').catch(() => {});
  console.error('Image migration failed:', error.message);
  process.exitCode = 1;
} finally {
  if (client) client.release();
  if (pool) await pool.end();
}
