import express from 'express';
import { toNodeHandler, fromNodeHeaders } from 'better-auth/node';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getAuth, getPool } from './auth.js';
import { sampleContent, validateContent } from './content.js';
import { readPreviewState, savePreviewState } from './preview-store.js';
import { readPostgresState, savePostgresState } from './postgres-store.js';
import { readPostgresImage, savePostgresImage } from './postgres-images.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const app = express();
const isLocalPreview = !process.env.VERCEL && process.env.NODE_ENV !== 'production' && !process.env.DATABASE_URL;
app.disable('x-powered-by');
if (process.env.VERCEL) app.set('trust proxy', 1);

// A public signup route must never create an administrator.
app.use('/api/auth', (req, res, next) => {
  if (!process.env.DATABASE_URL || !process.env.BETTER_AUTH_SECRET) return res.status(503).json({ error: 'Admin is not configured yet.' });
  if (req.path.toLowerCase().startsWith('/sign-up')) return res.status(403).json({ error: 'Public registration is disabled.' });
  return next();
});
app.all('/api/auth/*splat', (req, res) => {
  // Override client-provided values: Vercel supplies x-real-ip; local connections use the socket.
  req.headers['x-artist-client-ip'] = process.env.VERCEL ? (req.headers['x-real-ip'] || '') : (req.socket.remoteAddress || '');
  return toNodeHandler(getAuth())(req, res);
});

function sameOrigin(req, res, next) {
  const origin = req.get('origin');
  try {
    if (!origin || new URL(origin).origin !== `${req.protocol}://${req.get('host')}`) return res.status(403).json({ error: 'Invalid request origin.' });
  } catch { return res.status(403).json({ error: 'Invalid request origin.' }); }
  next();
}

async function requireAdmin(req, res, next) {
  if (isLocalPreview) { req.admin = { username: 'Local preview', preview: true }; return next(); }
  if (!process.env.DATABASE_URL || !process.env.BETTER_AUTH_SECRET) return res.status(503).json({ error: 'Admin is not configured yet.' });
  try {
    const session = await getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session || session.user.role !== 'admin' || session.user.banned) return res.status(401).json({ error: 'Please sign in as an administrator.' });
    req.admin = session.user;
    next();
  } catch (error) {
    console.error('Session check failed:', error.message);
    res.status(503).json({ error: 'Unable to check admin session.' });
  }
}

app.get('/api/content', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (isLocalPreview) {
    try { return res.json({ ...(await readPreviewState()), preview: true }); }
    catch (error) { console.error('Local preview read failed:', error.message); return res.status(500).json({ error: 'Unable to load local preview content.' }); }
  }
  if (!process.env.DATABASE_URL) return res.json({ content: await sampleContent(), revision: 0, demo: true });
  try {
    res.json(await readPostgresState(getPool()));
  } catch (error) {
    console.error('Content read failed:', error.message);
    res.status(503).json({ error: 'Unable to load website content.' });
  }
});

app.get('/api/admin/session', requireAdmin, (req, res) => res.json({ username: req.admin.username, name: req.admin.name, preview: Boolean(req.admin.preview) }));

app.put('/api/admin/content', sameOrigin, requireAdmin, express.json({ limit: '2mb' }), async (req, res) => {
  const { content, revision } = req.body || {};
  const invalid = validateContent(content);
  if (invalid || !Number.isInteger(revision)) return res.status(400).json({ error: invalid || 'Invalid revision.' });
  try {
    if (isLocalPreview) {
      const nextRevision = await savePreviewState(content, revision);
      if (nextRevision === null) return res.status(409).json({ error: 'Another admin changed the site. Reload before saving to avoid overwriting their changes.' });
      return res.json({ revision: nextRevision });
    }
    const nextRevision = await savePostgresState(getPool(), content, revision);
    if (nextRevision === null) return res.status(409).json({ error: 'Another admin changed the site. Reload before saving to avoid overwriting their changes.' });
    res.json({ revision: nextRevision });
  } catch (error) {
    console.error('Content save failed:', error.message);
    res.status(500).json({ error: 'Unable to save changes.' });
  }
});

function imageType(data) {
  if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return ['png', 'image/png'];
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return ['jpg', 'image/jpeg'];
  if (data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') return ['webp', 'image/webp'];
  return null;
}

app.get('/api/images/:id', async (req, res) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id)) return res.sendStatus(404);
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'Image storage is not configured yet.' });
  try {
    const image = await readPostgresImage(getPool(), req.params.id);
    if (!image) return res.sendStatus(404);
    res.set({ 'Content-Type': image.content_type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' });
    res.send(image.data);
  } catch (error) {
    console.error('Image read failed:', error.message);
    res.status(503).json({ error: 'Unable to load the image.' });
  }
});

app.post('/api/admin/upload', sameOrigin, requireAdmin, express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '4mb' }), async (req, res) => {
  if (!Buffer.isBuffer(req.body)) return res.status(400).json({ error: 'Choose a PNG, JPEG, or WebP image.' });
  const type = imageType(req.body);
  if (!type || type[1] !== req.get('content-type')) return res.status(400).json({ error: 'Invalid image file.' });
  try {
    if (isLocalPreview) {
      const directory = path.join(root, 'images', 'uploads');
      const name = `${randomUUID()}.${type[0]}`;
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, name), req.body, { flag: 'wx' });
      return res.json({ url: `/images/uploads/${name}` });
    }
    if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'Image storage is not configured yet.' });
    const id = await savePostgresImage(getPool(), req.body, type[1]);
    res.json({ url: `/api/images/${id}` });
  } catch (error) {
    console.error('Upload failed:', error.message);
    res.status(500).json({ error: 'Could not upload the image.' });
  }
});

app.post('/api/admin/users', sameOrigin, requireAdmin, express.json({ limit: '16kb' }), async (req, res) => {
  if (isLocalPreview) return res.status(503).json({ error: 'Admin accounts are available after the database is configured.' });
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || !/^[a-zA-Z0-9_.-]{3,30}$/.test(username) || typeof password !== 'string' || password.length < 12 || password.length > 128) return res.status(400).json({ error: 'Username must be 3–30 letters, numbers, dots, underscores or hyphens; password must be 12–128 characters.' });
  try {
    await getAuth().api.createUser({ headers: fromNodeHeaders(req.headers), body: { name: username, email: `${username.toLowerCase()}@admin.invalid`, password, role: 'admin', data: { username } } });
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error('Admin creation failed:', error.message);
    res.status(400).json({ error: 'Could not create that username. It may already exist.' });
  }
});

app.use((error, req, res, next) => {
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'File too large. Images must be 4 MB or smaller.' });
  console.error(error.message);
  res.status(500).json({ error: 'An unexpected error occurred.' });
});

// Local preview serves an explicit public-file list, never secrets or source files.
app.get('/__local_preview_version__', async (req, res) => {
  try {
    const files = ['index.html', 'content.json', ...(await readdir(path.join(root, 'images'))).filter((name) => !name.startsWith('.')).map((name) => `images/${name}`)].sort();
    const versions = await Promise.all(files.map(async (name) => { const info = await stat(path.join(root, name)); return [name, info.mtimeMs, info.size]; }));
    if (isLocalPreview) versions.push(['revision', (await readPreviewState()).revision]);
    else if (process.env.DATABASE_URL) {
      const { rows } = await getPool().query('SELECT revision FROM gallery.site_settings WHERE id = 1');
      versions.push(['revision', rows[0]?.revision || 0]);
    }
    res.set('Cache-Control', 'no-store').json(versions);
  } catch { res.status(503).json({ error: 'Preview unavailable.' }); }
});
app.get('/', (req, res) => res.sendFile(path.join(root, 'index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(root, 'admin.html')));
app.get('/admin.js', (req, res) => res.sendFile(path.join(root, 'admin.js')));
app.get('/content.json', (req, res) => res.sendFile(path.join(root, 'content.json')));
app.use('/images', express.static(path.join(root, 'images'), { dotfiles: 'deny', index: false }));

export default app;
