import assert from 'node:assert/strict';
import test from 'node:test';
import { isActiveEditor } from '../lib/admin-access.js';

test('any active signed-in account can edit, but banned accounts cannot', () => {
  const user = { username: 'Alaa.Negm', role: 'admin', banned: false };
  assert.equal(isActiveEditor(user), true);
  assert.equal(isActiveEditor({ ...user, username: 'someone-else', role: 'user' }), true);
  assert.equal(isActiveEditor({ ...user, banned: true }), false);
  assert.equal(isActiveEditor(null), false);
});
