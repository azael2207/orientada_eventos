import { events } from '../../config/constants.js';
import { serialize } from '../../utils/Serializer.js';

export function registerLiveUpdates(bus) {
  const clients = new Set();

  function broadcast(event, payload) {
    const frame = `event: ${event}\ndata: ${serialize(payload)}\n\n`;
    for (const client of clients) {
      if (!client.write(frame)) client.destroy();
    }
  }

  for (const event of [events.changed, events.alert, events.heartbeat]) {
    bus.on(event, payload => broadcast(event, payload));
  }

  return {
    connect(request, response) {
      response.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive'
      });
      response.write(': connected\n\n');
      clients.add(response);
      response.once('close', () => clients.delete(response));
    },
    close() {
      for (const client of clients) client.end();
      clients.clear();
    }
  };
}
