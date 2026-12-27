import { randomUUID } from 'node:crypto';

export async function savePostgresImage(pool, data, contentType) {
  const id = randomUUID();
  await pool.query('INSERT INTO gallery.images (id, content_type, data) VALUES ($1, $2, $3)', [id, contentType, data]);
  return id;
}

export async function readPostgresImage(pool, id) {
  const { rows } = await pool.query('SELECT content_type, data FROM gallery.images WHERE id = $1', [id]);
  return rows[0] || null;
}
