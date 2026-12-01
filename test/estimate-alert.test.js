import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { events, HIGH_ESTIMATE_CENTS } from '../src/config/constants.js';
import { registerAlerts } from '../src/events/listeners/alertListener.js';

test('alerts at the estimate threshold and skips deletions', () => {
  const bus = new EventEmitter();
  const alerts = [];
  registerAlerts(bus);
  bus.on(events.alert, payload => alerts.push(payload));

  function publish(action, estimateCents) {
    bus.emit(events.changed, { action, order: { id: 1, estimateCents } });
  }

  publish('created', HIGH_ESTIMATE_CENTS - 1);
  publish('deleted', HIGH_ESTIMATE_CENTS);
  assert.deepEqual(alerts, []);
  publish('updated', HIGH_ESTIMATE_CENTS);
  assert.deepEqual(alerts, [{ id: 1, estimateCents: HIGH_ESTIMATE_CENTS }]);
});
