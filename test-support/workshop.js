import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

export const credentials = { username: 'test-admin', password: 'demo-password-for-tests' };
export const sampleOrder = {
  customer: 'Test Customer', plate: 'JAL-123', description: 'Inspect brakes',
  type: 'repair', status: 'Recibido', estimateCents: 95000
};

export async function createWorkshop(t) {
  const directory = await mkdtemp(join(tmpdir(), 'ruta33-test-'));
  let child;
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const exit = once(child, 'exit');
    child.kill();
    await exit;
  }

  t.after(async () => {
    await stop();
    await rm(directory, { recursive: true, force: true });
  });

  async function start() {
    child = spawn(process.execPath, ['src/server.js'], {
      env: { ...process.env, HOST: '127.0.0.1', PORT: '0', SECURE_COOKIE: '0',
        DB_PATH: join(directory, 'test.sqlite'), LOG_DIR: join(directory, 'logs') },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    child.stderr.pipe(process.stderr, { end: false });
    const lines = createInterface({ input: child.stdout });
    return new Promise((resolve, reject) => {
      child.once('error', reject);
      lines.once('close', () => reject(new Error('Workshop server exited before startup.')));
      lines.on('line', line => {
        const match = /^Ruta 33 en (http:\/\/127\.0\.0\.1:\d+)$/.exec(line);
        if (match) resolve(match[1]);
      });
    });
  }

  return { start, stop };
}

export function request(base, path, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  return fetch(base + path, { method, headers, body: JSON.stringify(body) });
}

export function sessionCookie(response) {
  return response.headers.get('set-cookie').split(';', 1)[0];
}
