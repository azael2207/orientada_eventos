import { SerialQueue, RecentStack } from '../../collections/DataStructures.js';
import { events } from '../../config/constants.js';
import { openAuditLog } from '../../utils/FileManager.js';

export async function registerAudit(bus, directory) {
  const append = await openAuditLog(directory);
  const queue = new SerialQueue();
  const recent = new RecentStack();

  function record(event, data) {
    const entry = { at: new Date().toISOString(), event, data };
    recent.push(entry);
    void queue.enqueue(() => append(entry)).catch(error => {
      console.error('No se pudo escribir la auditoría:', error.message);
    });
  }

  for (const event of [events.ready, events.changed, events.alert, events.report, events.cleanup]) {
    bus.on(event, payload => {
      if (event === events.changed) {
        const { action, order } = payload;
        record(event, { action, id: order.id, status: order.status });
        return;
      }
      record(event, payload);
    });
  }

  return { recent: () => recent.newestFirst(), drain: () => queue.drain(), record };
}
