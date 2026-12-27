import { readFile } from 'node:fs/promises';
import { validateContent } from './content.js';

const collections = ['works', 'small', 'filters', 'news', 'tv', 'timeline'];

async function writeContent(client, content, revision) {
  const settings = { ...content };
  for (const key of collections) delete settings[key];
  await client.query('INSERT INTO gallery.site_settings (id, revision, data) VALUES (1, $1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET revision = excluded.revision, data = excluded.data', [revision, JSON.stringify(settings)]);
  await client.query('DELETE FROM gallery.artwork_filters; DELETE FROM gallery.artwork_exhibitions; DELETE FROM gallery.artworks; DELETE FROM gallery.small_works; DELETE FROM gallery.filters; DELETE FROM gallery.exhibitions; DELETE FROM gallery.interviews; DELETE FROM gallery.timeline_entries');
  for (const [table, items] of [['filters', content.filters], ['exhibitions', content.news]]) {
    for (const [position, item] of items.entries()) await client.query(`INSERT INTO gallery.${table} (id, position, data) VALUES ($1, $2, $3::jsonb)`, [item.id, position, JSON.stringify(item)]);
  }
  for (const [table, items] of [['small_works', content.small], ['interviews', content.tv], ['timeline_entries', content.timeline]]) {
    for (const [position, item] of items.entries()) await client.query(`INSERT INTO gallery.${table} (position, data) VALUES ($1, $2::jsonb)`, [position, JSON.stringify(item)]);
  }
  for (const [position, work] of content.works.entries()) {
    const { filters, exhibitions, ...fields } = work;
    await client.query('INSERT INTO gallery.artworks (position, data) VALUES ($1, $2::jsonb)', [position, JSON.stringify(fields)]);
    for (const [index, id] of filters.entries()) await client.query('INSERT INTO gallery.artwork_filters (artwork_position, position, filter_id) VALUES ($1, $2, $3)', [position, index, id]);
    for (const [index, id] of exhibitions.entries()) await client.query('INSERT INTO gallery.artwork_exhibitions (artwork_position, position, exhibition_id) VALUES ($1, $2, $3)', [position, index, id]);
  }
}

// Initialize only a new gallery schema; never overwrite an existing gallery.
export async function initializePostgresStore(pool, state) {
  const invalid = validateContent(state.content);
  if (invalid || !Number.isInteger(state.revision) || state.revision < 0) throw new Error(invalid || 'Invalid revision');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('artist-gallery-schema-v1'))");
    const existing = await client.query("SELECT to_regnamespace('gallery') AS schema_name, to_regclass('public.website_content') AS old_content");
    if (existing.rows[0].schema_name) {
      const table = await client.query("SELECT to_regclass('gallery.site_settings') AS name");
      if (!table.rows[0].name) throw new Error('A gallery schema already exists but is not a recognized gallery database. No data was changed.');
      const row = await client.query('SELECT revision FROM gallery.site_settings WHERE id = 1');
      if (!row.rows.length) throw new Error('The existing gallery schema has no settings row. No data was changed.');
      await client.query(await readFile(new URL('../database/migrations/001_images.sql', import.meta.url), 'utf8'));
      await client.query('COMMIT');
      return { created: false, revision: row.rows[0].revision };
    }
    if (existing.rows[0].old_content) {
      const old = await client.query('SELECT EXISTS (SELECT 1 FROM public.website_content) AS has_data');
      if (old.rows[0].has_data) throw new Error('This database already contains website_content. Choose how to migrate that existing data before continuing.');
    }
    await client.query(await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8'));
    await client.query(await readFile(new URL('../database/migrations/001_images.sql', import.meta.url), 'utf8'));
    await writeContent(client, state.content, state.revision);
    await client.query('COMMIT');
    return { created: true, revision: state.revision };
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

export async function readPostgresState(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const settings = (await client.query('SELECT revision, data FROM gallery.site_settings WHERE id = 1')).rows[0];
    if (!settings) throw new Error('Gallery content has not been initialized');
    const content = settings.data;
    for (const [key, table] of [['filters', 'filters'], ['news', 'exhibitions'], ['small', 'small_works'], ['tv', 'interviews'], ['timeline', 'timeline_entries'], ['works', 'artworks']]) {
      content[key] = (await client.query(`SELECT data FROM gallery.${table} ORDER BY position`)).rows.map((row) => row.data);
    }
    for (const work of content.works) { work.filters = []; work.exhibitions = []; }
    for (const row of (await client.query('SELECT artwork_position, filter_id FROM gallery.artwork_filters ORDER BY artwork_position, position')).rows) content.works[row.artwork_position].filters.push(row.filter_id);
    for (const row of (await client.query('SELECT artwork_position, exhibition_id FROM gallery.artwork_exhibitions ORDER BY artwork_position, position')).rows) content.works[row.artwork_position].exhibitions.push(row.exhibition_id);
    await client.query('COMMIT');
    return { content, revision: settings.revision };
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

export async function savePostgresState(pool, content, revision) {
  const invalid = validateContent(content);
  if (invalid || !Number.isInteger(revision) || revision < 0) throw new Error(invalid || 'Invalid revision');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = (await client.query('SELECT revision FROM gallery.site_settings WHERE id = 1 FOR UPDATE')).rows[0];
    if (!current) throw new Error('Gallery content has not been initialized');
    if (current.revision !== revision) { await client.query('ROLLBACK'); return null; }
    await writeContent(client, content, revision + 1);
    await client.query('COMMIT');
    return revision + 1;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
