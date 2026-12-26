import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { sampleContent } from '../lib/content.js';
import { createPreviewStore } from '../lib/preview-store.js';

test('imports existing content, stores it in tables, and protects concurrent edits', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'artist-sqlite-test-'));
  const databasePath = join(directory, 'gallery.sqlite');
  const legacyPath = join(directory, 'preview.json');
  const content = await sampleContent();
  const original = { content, revision: 7 };
  await writeFile(legacyPath, JSON.stringify(original));
  const first = createPreviewStore({ databasePath, legacyPath });
  const second = createPreviewStore({ databasePath, legacyPath });
  try {
    assert.deepEqual(await first.read(), original);
    assert.deepEqual(await second.read(), original);
    const db = new DatabaseSync(databasePath, { readOnly: true });
    try {
      const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((row) => row.name);
      for (const name of ['artworks', 'small_works', 'filters', 'exhibitions', 'interviews', 'timeline_entries', 'site_settings', 'artwork_filters', 'artwork_exhibitions']) assert.ok(tables.includes(name), name);
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM artworks').get().n, content.works.length);
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM small_works').get().n, content.small.length);
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM interviews').get().n, content.tv.length);
    } finally { db.close(); }

    const updated = structuredClone(content);
    updated.home.name = 'Updated artist';
    updated.works[0].filters = [content.filters[0].id];
    updated.works[0].exhibitions = [content.news[0].id];
    assert.equal(await first.save(updated, 7), 8);
    assert.equal(await second.save(content, 7), null);
    assert.deepEqual(await second.read(), { content: updated, revision: 8 });
    assert.equal(await readFile(legacyPath, 'utf8'), JSON.stringify(original));
    await first.close(); await second.close();

    await writeFile(legacyPath, 'not valid JSON');
    const reopened = createPreviewStore({ databasePath, legacyPath });
    try { assert.deepEqual(await reopened.read(), { content: updated, revision: 8 }); }
    finally { await reopened.close(); }
  } finally {
    await first.close(); await second.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('starts from sample content when there is no legacy preview', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'artist-sqlite-test-'));
  const content = await sampleContent();
  const store = createPreviewStore({ databasePath: join(directory, 'gallery.sqlite'), legacyPath: join(directory, 'missing.json'), initialContent: async () => content });
  try { assert.deepEqual(await store.read(), { content, revision: 0 }); }
  finally { await store.close(); await rm(directory, { recursive: true, force: true }); }
});
