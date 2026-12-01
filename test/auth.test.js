import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkshop, credentials, request, sampleOrder, sessionCookie } from '../test-support/workshop.js';

test('orders and live events require a session and sign-out revokes it', async t => {
  const workshop = await createWorkshop(t);
  const base = await workshop.start();

  for (const path of ['/api/orders', '/api/events', '/api/report']) {
    assert.equal((await request(base, path)).status, 401);
  }
  assert.equal((await request(base, '/api/orders', {
    method: 'POST', body: sampleOrder
  })).status, 401);

  const setup = await request(base, '/api/setup', { method: 'POST', body: credentials });
  assert.equal(setup.status, 200);
  const cookie = sessionCookie(setup);
  assert.equal((await request(base, '/api/orders', { cookie })).status, 200);
  const signOut = await request(base, '/api/logout', { method: 'POST', cookie, body: {} });
  assert.equal(signOut.status, 200);
  assert.equal((await request(base, '/api/orders', { cookie })).status, 401);
});
