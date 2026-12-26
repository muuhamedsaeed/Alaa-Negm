import app from '../lib/app.js';
// Express and Better Auth consume request bodies themselves, including binary uploads.
export const config = { api: { bodyParser: false } };
export default app;
