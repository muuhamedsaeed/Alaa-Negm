import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const samplePath = new URL('../content.json', import.meta.url);

// Upgrade the original static content without overwriting the original file.
export function normalizeContent(value) {
  const c = structuredClone(value);
  delete c.press;
  if (c.labels) delete c.labels.press;
  c.news = (c.news || []).map((item) => ({ ...item, id: item.id || randomUUID() }));
  c.filters ||= [...new Set((c.works || []).map((w) => w.series).filter(Boolean))].map((name) => ({ id: randomUUID(), name }));
  const filterByName = new Map(c.filters.map((f) => [f.name, f.id]));
  c.works = (c.works || []).map((w) => ({
    ...w,
    id: w.id || randomUUID(),
    filters: w.filters || (filterByName.has(w.series) ? [filterByName.get(w.series)] : []),
    exhibitions: w.exhibitions || c.news.filter((n) => n.title === w.series).map((n) => n.id),
  }));
  c.small = (c.small || []).map((w) => ({ ...w, id: w.id || randomUUID() }));
  return c;
}

export async function sampleContent() {
  return normalizeContent(JSON.parse(await readFile(samplePath, 'utf8')));
}

export function validateContent(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return 'Invalid content';
  for (const key of ['home', 'bio', 'contact', 'labels', 'colors']) {
    if (!c[key] || typeof c[key] !== 'object' || Array.isArray(c[key])) return `Invalid ${key}`;
  }
  for (const key of ['works', 'small', 'news', 'tv', 'timeline', 'filters']) {
    if (!Array.isArray(c[key]) || c[key].length > 500) return `Invalid ${key}`;
    if (c[key].some((v) => !v || typeof v !== 'object' || Array.isArray(v))) return `Invalid ${key} item`;
  }
  if (c.filters.some((f) => typeof f.id !== 'string' || typeof f.name !== 'string' || !f.name.trim())) return 'Every filter needs an id and name';
  if (c.news.some((n) => typeof n.id !== 'string' || typeof n.title !== 'string' || !n.title.trim())) return 'Every exhibition needs an id and title';
  if (new Set(c.filters.map((f) => f.id)).size !== c.filters.length || new Set(c.news.map((n) => n.id)).size !== c.news.length) return 'Duplicate filter or exhibition id';
  const filters = new Set(c.filters.map((f) => f.id));
  const news = new Set(c.news.map((n) => n.id));
  for (const work of c.works) {
    if (typeof work.title !== 'string' || !work.title.trim() || !Array.isArray(work.filters) || !Array.isArray(work.exhibitions)) return 'Each artwork needs a title, filters, and exhibitions';
    if (work.filters.some((id) => !filters.has(id)) || work.exhibitions.some((id) => !news.has(id))) return 'An artwork refers to a missing filter or exhibition';
  }
  return null;
}
