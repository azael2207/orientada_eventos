import { events, HIGH_ESTIMATE_CENTS } from '../../config/constants.js';

export function registerAlerts(bus) {
  bus.on(events.changed, ({ action, order }) => {
    if (action !== 'deleted' && order.estimateCents >= HIGH_ESTIMATE_CENTS) {
      bus.emit(events.alert, { id: order.id, estimateCents: order.estimateCents });
    }
  });
}
