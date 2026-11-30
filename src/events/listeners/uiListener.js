import { events } from '../../config/constants.js';
import { serialize } from '../../utils/Serializer.js';

export function registerLiveUpdates(bus) {
  const clients = new Map();

  function disconnectInvalid() {
    for (const [client, isAuthorized] of clients) {
      if (!isAuthorized()) {
        clients.delete(client);
        client.end();
      }
    }
  }

  function broadcast(event, payload) {
    const frame = `event: ${event}\ndata: ${serialize(payload)}\n\n`;
    disconnectInvalid();
    for (const client of clients.keys()) {
      if (!client.write(frame)) client.destroy();
    }
  }

  for (const event of [events.changed, events.alert, events.heartbeat]) {
    bus.on(event, payload => broadcast(event, payload));
  }

  return {
    disconnectInvalid,
    connect(response, isAuthorized) {
      response.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive'
      });
      response.write(': connected\n\n');
      clients.set(response, isAuthorized);
      response.once('close', () => clients.delete(response));
    },
    close() {
      for (const client of clients.keys()) client.end();
      clients.clear();
    }
  };
}
