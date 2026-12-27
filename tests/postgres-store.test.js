import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import { sampleContent } from '../lib/content.js';
import { initializePostgresStore, readPostgresState, savePostgresState } from '../lib/postgres-store.js';
import { readPostgresImage, savePostgresImage } from '../lib/postgres-images.js';

// TEST_DATABASE_URL must point to a new, disposable PostgreSQL database.
test('PostgreSQL imports content, preserves existing data, and detects stale writes', { skip: !process.env.TEST_DATABASE_URL }, async () => {
  const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  try {
    const content = await sampleContent();
    const original = { content, revision: 7 };
    assert.deepEqual(await initializePostgresStore(pool, original), { created: true, revision: 7 });
    assert.deepEqual(await readPostgresState(pool), original);
    const edited = structuredClone(content);
    edited.home.name = 'Updated artist';
    edited.works[0].filters = [content.filters[0].id];
    edited.works[0].exhibitions = [content.news[0].id];
    assert.equal(await savePostgresState(pool, edited, 7), 8);
    assert.equal(await savePostgresState(pool, content, 7), null);
    assert.deepEqual(await readPostgresState(pool), { content: edited, revision: 8 });
    assert.deepEqual(await initializePostgresStore(pool, original), { created: false, revision: 8 });
    assert.deepEqual(await readPostgresState(pool), { content: edited, revision: 8 });
    const tables = await pool.query("SELECT tablename FROM pg_tables WHERE schemaname = 'gallery'");
    assert.equal(tables.rowCount, 10);
    const imageBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    const imageId = await savePostgresImage(pool, imageBytes, 'image/png');
    assert.deepEqual(await readPostgresImage(pool, imageId), { content_type: 'image/png', data: imageBytes });
    assert.equal(await readPostgresImage(pool, '00000000-0000-4000-8000-000000000000'), null);
    await assert.rejects(savePostgresImage(pool, imageBytes, 'text/html'), { code: '23514' });
    await assert.rejects(pool.query("INSERT INTO gallery.artwork_filters VALUES (99999, 0, 'missing')"), { code: '23503' });
  } finally { await pool.end(); }
});
