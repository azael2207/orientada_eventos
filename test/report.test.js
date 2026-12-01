import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkshop, credentials, request, sampleOrder, sessionCookie } from '../test-support/workshop.js';

test('the worker reports counts and estimates grouped by status', async t => {
  const workshop = await createWorkshop(t);
  const base = await workshop.start();
  const setup = await request(base, '/api/setup', { method: 'POST', body: credentials });
  assert.equal(setup.status, 200);
  const cookie = sessionCookie(setup);

  for (const [status, estimateCents] of [['Listo', 10000], ['Listo', 20000], ['Recibido', 30000]]) {
    const response = await request(base, '/api/orders', {
      method: 'POST', body: { ...sampleOrder, status, estimateCents }, cookie
    });
    assert.equal(response.status, 201);
  }

  const response = await request(base, '/api/report', { cookie });
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.deepEqual(report.totals, { count: 3, estimateCents: 60000, averageCents: 20000 });
  assert.deepEqual(report.byStatus, [
    { status: 'Listo', count: 2, estimateCents: 30000 },
    { status: 'Recibido', count: 1, estimateCents: 30000 }
  ]);
});
