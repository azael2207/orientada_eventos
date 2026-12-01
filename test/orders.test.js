import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkshop, credentials, request, sampleOrder, sessionCookie } from '../test-support/workshop.js';

test('a saved order survives a restart', async t => {
  const workshop = await createWorkshop(t);
  let base = await workshop.start();
  const setup = await request(base, '/api/setup', { method: 'POST', body: credentials });
  assert.equal(setup.status, 200);
  const saved = await request(base, '/api/orders', {
    method: 'POST', body: sampleOrder, cookie: sessionCookie(setup)
  });
  assert.equal(saved.status, 201);
  const order = await saved.json();
  await workshop.stop();

  base = await workshop.start();
  const login = await request(base, '/api/login', { method: 'POST', body: credentials });
  assert.equal(login.status, 200);
  const retrieved = await request(base, `/api/orders/${order.id}`, { cookie: sessionCookie(login) });
  assert.equal(retrieved.status, 200);
  assert.deepEqual(await retrieved.json(), order);
});
