import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { getAuth, getPool } from '../lib/auth.js';

const rl = readline.createInterface({ input: stdin, output: stdout });
try {
  if (!stdin.isTTY) throw new Error('Run this command in an interactive terminal.');
  const name = process.env.ADMIN_USERNAME?.trim();
  if (!name) throw new Error('Set ADMIN_USERNAME to the one username allowed to access the admin page.');
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(name)) throw new Error('Use 3–30 letters, numbers, underscores, periods, or hyphens.');
  rl.close();
  console.log(`Creating the single admin account for ${name}.`);
  stdout.write('Password (at least 12 characters): ');
  stdin.setRawMode(true);
  stdin.resume();
  const password = await new Promise((resolve, reject) => {
    let value = '';
    const onData = (chunk) => {
      for (const char of chunk.toString()) {
        if (char === '\u0003') { stdin.off('data', onData); reject(new Error('Cancelled.')); return; }
        if (char === '\r' || char === '\n') { stdin.off('data', onData); resolve(value); return; }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else if (char >= ' ') value += char;
      }
    };
    stdin.on('data', onData);
  });
  stdin.setRawMode(false);
  stdin.pause();
  stdout.write('\n');
  if (password.length < 12) throw new Error('Password must be at least 12 characters.');
  await getAuth().api.createUser({ body: { name, email: `${name.toLowerCase()}@admin.invalid`, password, role: 'admin', data: { username: name } } });
  console.log('Admin account created.');
} catch (error) {
  console.error('Could not create admin:', error.message);
  process.exitCode = 1;
} finally {
  if (stdin.isTTY && stdin.isRaw) stdin.setRawMode(false);
  rl.close();
  try { await getPool().end(); } catch {}
}
