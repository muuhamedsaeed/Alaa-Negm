import { betterAuth } from 'better-auth';
import { admin } from 'better-auth/plugins/admin';
import { username } from 'better-auth/plugins/username';
import pg from 'pg';

let pool;
let auth;

export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured');
  return pool ||= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 10000 });
}

export function getAuth() {
  if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) throw new Error('BETTER_AUTH_SECRET must be at least 32 characters');
  return auth ||= betterAuth({
    database: getPool(),
    secret: process.env.BETTER_AUTH_SECRET,
    ...(process.env.BETTER_AUTH_URL ? { baseURL: process.env.BETTER_AUTH_URL } : {}),
    emailAndPassword: { enabled: true, minPasswordLength: 12 },
    advanced: { ipAddress: { ipAddressHeaders: ['x-artist-client-ip'] } },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 30, customRules: { '/sign-in/username': { window: 60, max: 5 }, '/sign-up/email': { window: 60, max: 5 } } },
    session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 60 },
    plugins: [username({ usernameValidator: (value) => /^[a-zA-Z0-9_.-]+$/.test(value) }), admin()],
  });
}
