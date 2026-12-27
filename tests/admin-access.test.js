import assert from 'node:assert/strict';
import test from 'node:test';
import { isDesignatedAdmin } from '../lib/admin-access.js';

test('only the configured, active administrator is allowed', () => {
  const user = { username: 'Alaa.Negm', role: 'admin', banned: false };
  assert.equal(isDesignatedAdmin(user, 'alaa.negm'), true);
  assert.equal(isDesignatedAdmin({ ...user, username: 'someone-else' }, 'alaa.negm'), false);
  assert.equal(isDesignatedAdmin({ ...user, role: 'user' }, 'alaa.negm'), false);
  assert.equal(isDesignatedAdmin({ ...user, banned: true }, 'alaa.negm'), false);
  assert.equal(isDesignatedAdmin(user, ''), false);
});
