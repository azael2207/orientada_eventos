import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './config/database.js';
import { events } from './config/constants.js';
import { bus } from './events/AppEventEmitter.js';
import { registerAudit } from './events/listeners/auditListener.js';
import { registerAlerts } from './events/listeners/alertListener.js';
import { registerLiveUpdates } from './events/listeners/uiListener.js';
import { AuthService } from './services/AuthService.js';
import { OrderService } from './services/OrderService.js';
import { generateReport } from './services/ReportService.js';
import { HttpError } from './utils/Errors.js';
import { deserialize, serialize } from './utils/Serializer.js';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/login', ['login.html', 'text/html']],
  ['/js/login.js', ['js/login.js', 'text/javascript']],
  ['/css/styles.css', ['css/styles.css', 'text/css']],
  ['/js/app.js', ['js/app.js', 'text/javascript']]
]);
const root = fileURLToPath(new URL('../', import.meta.url));
const path = resolve(process.env.DB_PATH || resolve(root, 'data/workshop.sqlite'));
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';

function send(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(serialize(body));
}

async function readBody(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] || '')) {
    request.resume();
    throw new HttpError(415, 'Envía el contenido como application/json.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 16384) {
      request.resume();
      throw new HttpError(413, 'El cuerpo supera 16 KB.');
    }
    chunks.push(chunk);
  }
  let value;
  try {
    value = deserialize(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'El cuerpo debe ser JSON válido.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'Se esperaba un objeto JSON.');
  }
  return value;
}

async function start() {
  const audit = await registerAudit(bus, process.env.LOG_DIR || resolve(root, 'logs'));
  const db = await openDatabase(path);
  const auth = new AuthService(db);
  const orders = new OrderService(db, bus);
  const live = registerLiveUpdates(bus);
  registerAlerts(bus);

  async function route(request, response) {
    const url = new URL(request.url, 'http://localhost');
    const { method } = request;
    const asset = assets.get(url.pathname);
    const session = auth.getSession(request);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");

    if (method === 'GET' && ((url.pathname === '/' && !session) ||
        (url.pathname === '/login' && session))) {
      response.writeHead(303, { Location: session ? '/' : '/login' });
      return response.end();
    }

    if (method !== 'GET' && request.headers.origin) {
      const scheme = process.env.SECURE_COOKIE === '1' ? 'https' : 'http';
      if (request.headers.origin !== scheme + '://' + request.headers.host) {
        throw new HttpError(403, 'La solicitud debe originarse en el taller.');
      }
    }
    if (method === 'GET' && asset) {
      const [file, type] = asset;
      const content = await readFile(resolve(root, 'public', file));
      response.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
      return response.end(content);
    }
    if (method === 'GET' && url.pathname === '/api/session') {
      return send(response, 200, { username: session?.username ?? null, needsSetup: auth.needsSetup });
    }
    if (method === 'POST' && ['/api/setup', '/api/login'].includes(url.pathname)) {
      const data = await readBody(request);
      let username;
      if (url.pathname === '/api/setup') {
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress)) {
          throw new HttpError(403, 'Crea la primera cuenta desde el equipo que ejecuta el servidor.');
        }
        username = await auth.setup(data);
      } else {
        username = await auth.login(data);
      }
      auth.createSession(username, request, response);
      live.disconnectInvalid();
      return send(response, 200, { username });
    }
    if (url.pathname.startsWith('/api/') && !session) {
      throw new HttpError(401, 'Inicia sesión para continuar.');
    }
    if (method === 'POST' && url.pathname === '/api/logout') {
      await readBody(request);
      auth.endSession(request, response);
      live.disconnectInvalid();
      return send(response, 200, { signedOut: true });
    }
    if (method === 'GET' && url.pathname === '/api/events') {
      return live.connect(response, () => Boolean(auth.getSession(request)));
    }
    if (method === 'GET' && url.pathname === '/api/activity') return send(response, 200, audit.recent());
    if (method === 'GET' && url.pathname === '/api/report') {
      return send(response, 200, await generateReport(path, bus));
    }
    if (url.pathname === '/api/orders') {
      if (method === 'GET') return send(response, 200, orders.list());
      if (method === 'POST') return send(response, 201, orders.create(await readBody(request)));
      throw new HttpError(405, 'Método no permitido.');
    }
    const match = /^\/api\/orders\/(\d+)$/.exec(url.pathname);
    if (match && Number.isSafeInteger(Number(match[1]))) {
      const id = Number(match[1]);
      if (method === 'GET') return send(response, 200, orders.get(id));
      if (method === 'PUT') return send(response, 200, orders.update(id, await readBody(request)));
      if (method === 'DELETE') {
        orders.remove(id);
        response.writeHead(204);
        return response.end();
      }
      throw new HttpError(405, 'Método no permitido.');
    }
    throw new HttpError(404, 'Ruta no encontrada.');
  }

  const server = createServer(async (request, response) => {
    try {
      await route(request, response);
    } catch (error) {
      if (!(error instanceof HttpError)) {
        console.error(error);
        audit.record('system:error', { message: error.message });
      }
      if (!response.headersSent) {
        send(response, error.status || 500, { error: error.status ? error.message : 'Error interno.' });
      } else {
        response.destroy();
      }
    }
  });

  let closing = false;
  function shutdown(reason, code = 0) {
    if (closing) return;
    closing = true;
    clearInterval(heartbeat);
    live.close();
    server.close(async () => {
      try {
        bus.emit(events.cleanup, { reason });
        db.close();
        await audit.drain();
      } catch (error) {
        console.error(error);
        code = 1;
      }
      process.exitCode = code;
    });
  }

  const heartbeat = setInterval(() => bus.emit(events.heartbeat, { at: new Date().toISOString() }), 15000);
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.on('uncaughtException', error => {
    console.error(error);
    audit.record('system:exception', { message: error.message });
    shutdown('uncaughtException', 1);
  });
  server.on('error', error => {
    console.error(error);
    shutdown('server:error', 1);
  });
  server.listen(port, host, () => {
    const listeningPort = server.address().port;
    bus.emit(events.ready, { port: listeningPort });
    console.log(`Ruta 33 en http://${host}:${listeningPort}`);
  });
}

try {
  await start();
} catch (error) {
  console.error('No se pudo iniciar el taller:', error.message);
  process.exitCode = 1;
}
