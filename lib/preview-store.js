import { mkdir, open as openFile, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { sampleContent, validateContent } from './content.js';

const schemaPath = new URL('../database/sqlite-legacy-schema.sql', import.meta.url);
const collections = ['works', 'small', 'filters', 'news', 'tv', 'timeline'];

// A store instance is independently configurable so tests never touch the user's database.
export function createPreviewStore({ databasePath, legacyPath, initialContent = sampleContent }) {
  let opening;

  async function open() {
    if (opening) return opening;
    opening = (async () => {
      await mkdir(dirname(databasePath), { recursive: true, mode: 0o700 });
      try { const file = await openFile(databasePath, 'wx', 0o600); await file.close(); }
      catch (error) { if (error.code !== 'EEXIST') throw error; }
      const db = new DatabaseSync(databasePath);
      try {
        db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
        db.exec(await readFile(schemaPath, 'utf8'));
        if (!db.prepare('SELECT 1 FROM site_settings WHERE id = 1').get()) {
          let initial;
          try {
            initial = JSON.parse(await readFile(legacyPath, 'utf8'));
            if (!Number.isInteger(initial.revision) || initial.revision < 0 || validateContent(initial.content)) throw new Error('Invalid local preview content');
          } catch (error) {
            if (error.code !== 'ENOENT') throw error;
            initial = { content: await initialContent(), revision: 0 };
          }
          db.exec('BEGIN IMMEDIATE');
          try {
            if (!db.prepare('SELECT 1 FROM site_settings WHERE id = 1').get()) writeContent(db, initial.content, initial.revision);
            db.exec('COMMIT');
          } catch (error) { db.exec('ROLLBACK'); throw error; }
        }
        return db;
      } catch (error) { db.close(); throw error; }
    })().catch((error) => { opening = undefined; throw error; });
    return opening;
  }

  return {
    async read() {
      const db = await open();
      db.exec('BEGIN');
      try {
        const settings = db.prepare('SELECT revision, data FROM site_settings WHERE id = 1').get();
        const content = JSON.parse(settings.data);
        const rows = (table) => db.prepare(`SELECT data FROM ${table} ORDER BY position`).all().map((row) => JSON.parse(row.data));
        content.filters = rows('filters'); content.news = rows('exhibitions');
        content.small = rows('small_works'); content.tv = rows('interviews'); content.timeline = rows('timeline_entries');
        content.works = rows('artworks');
        for (const work of content.works) { work.filters = []; work.exhibitions = []; }
        for (const row of db.prepare('SELECT artwork_position, filter_id FROM artwork_filters ORDER BY artwork_position, position').all()) content.works[row.artwork_position].filters.push(row.filter_id);
        for (const row of db.prepare('SELECT artwork_position, exhibition_id FROM artwork_exhibitions ORDER BY artwork_position, position').all()) content.works[row.artwork_position].exhibitions.push(row.exhibition_id);
        db.exec('COMMIT');
        return { content, revision: settings.revision };
      } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    async save(content, revision) {
      const invalid = validateContent(content);
      if (invalid || !Number.isInteger(revision) || revision < 0) throw new Error(invalid || 'Invalid revision');
      const db = await open();
      db.exec('BEGIN IMMEDIATE');
      try {
        const current = db.prepare('SELECT revision FROM site_settings WHERE id = 1').get();
        if (current.revision !== revision) { db.exec('ROLLBACK'); return null; }
        writeContent(db, content, revision + 1);
        db.exec('COMMIT');
        return revision + 1;
      } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    async close() {
      if (opening) { const db = await opening; db.close(); opening = undefined; }
    },
  };
}

function writeContent(db, content, revision) {
  const settings = { ...content };
  for (const key of collections) delete settings[key];
  db.prepare('INSERT INTO site_settings (id, revision, data) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET revision = excluded.revision, data = excluded.data').run(revision, JSON.stringify(settings));
  db.exec('DELETE FROM artwork_filters; DELETE FROM artwork_exhibitions; DELETE FROM artworks; DELETE FROM small_works; DELETE FROM filters; DELETE FROM exhibitions; DELETE FROM interviews; DELETE FROM timeline_entries;');
  const saveRows = (table, items) => {
    const insert = db.prepare(`INSERT INTO ${table} (position, data) VALUES (?, ?)`);
    items.forEach((item, position) => insert.run(position, JSON.stringify(item)));
  };
  const saveNamedRows = (table, items) => {
    const insert = db.prepare(`INSERT INTO ${table} (id, position, data) VALUES (?, ?, ?)`);
    items.forEach((item, position) => insert.run(item.id, position, JSON.stringify(item)));
  };
  saveNamedRows('filters', content.filters); saveNamedRows('exhibitions', content.news);
  saveRows('small_works', content.small); saveRows('interviews', content.tv); saveRows('timeline_entries', content.timeline);
  const artwork = db.prepare('INSERT INTO artworks (position, data) VALUES (?, ?)');
  const filter = db.prepare('INSERT INTO artwork_filters (artwork_position, position, filter_id) VALUES (?, ?, ?)');
  const exhibition = db.prepare('INSERT INTO artwork_exhibitions (artwork_position, position, exhibition_id) VALUES (?, ?, ?)');
  content.works.forEach((work, position) => {
    const { filters, exhibitions, ...fields } = work;
    artwork.run(position, JSON.stringify(fields));
    filters.forEach((id, index) => filter.run(position, index, id));
    exhibitions.forEach((id, index) => exhibition.run(position, index, id));
  });
}

const store = createPreviewStore({
  databasePath: fileURLToPath(new URL('../database/gallery.sqlite', import.meta.url)),
  legacyPath: new URL('../.preview-content.json', import.meta.url),
});
export const readPreviewState = () => store.read();
export const savePreviewState = (content, revision) => store.save(content, revision);
