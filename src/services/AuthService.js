import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from '../utils/Errors.js';

const hashPassword = promisify(scrypt);
const sessionSeconds = 8 * 60 * 60;
const passwordPattern = /^.{10,128}$/su;
const usernamePattern = /^[a-zA-Z0-9_.-]{3,32}$/;

export class AuthService {
  #db;
  #sessions = new Map();
  #attemptTimes = [];

  constructor(db) {
    this.#db = db;
    db.exec(`
      CREATE TABLE IF NOT EXISTS workshop_admin (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        username TEXT NOT NULL,
        salt BLOB NOT NULL,
        password_hash BLOB NOT NULL
      ) STRICT;
    `);
  }

  #account() {
    return this.#db.prepare('SELECT * FROM workshop_admin WHERE id = 1').get();
  }

  get needsSetup() {
    return !this.#account();
  }

  #limitAttempts() {
    const now = Date.now();
    this.#attemptTimes = this.#attemptTimes.filter(at => at > now - 60_000);
    if (this.#attemptTimes.length >= 10) {
      throw new HttpError(429, 'Demasiados intentos. Espera un minuto.');
    }
    this.#attemptTimes.push(now);
  }

  async setup({ username, password }) {
    if (!this.needsSetup) throw new HttpError(409, 'Ya existe una cuenta de administrador.');
    if (typeof username !== 'string' || !usernamePattern.test(username.trim())) {
      throw new HttpError(400, 'El usuario debe tener de 3 a 32 caracteres: letras, números, punto, guion o guion bajo.');
    }
    if (typeof password !== 'string' || !passwordPattern.test(password)) {
      throw new HttpError(400, 'La contraseña debe tener de 10 a 128 caracteres.');
    }
    this.#limitAttempts();
    const salt = randomBytes(16);
    const hash = await hashPassword(password, salt, 64);
    const result = this.#db.prepare(`
      INSERT OR IGNORE INTO workshop_admin (id, username, salt, password_hash) VALUES (1, ?, ?, ?)
    `).run(username.trim(), salt, hash);
    if (result.changes !== 1) throw new HttpError(409, 'Ya existe una cuenta de administrador.');
    return username.trim();
  }

  async login({ username, password }) {
    this.#limitAttempts();
    const account = this.#account();
    if (!account || typeof password !== 'string' || password.length > 256) {
      throw new HttpError(401, 'Usuario o contraseña incorrectos.');
    }
    const hash = await hashPassword(password, account.salt, 64);
    if (!timingSafeEqual(hash, account.password_hash) || username !== account.username) {
      throw new HttpError(401, 'Usuario o contraseña incorrectos.');
    }
    return account.username;
  }

  getSession(request) {
    const token = /(?:^|;\s*)ruta33_session=([a-f0-9]{64})(?:;|$)/
      .exec(request.headers.cookie || '')?.[1];
    const session = this.#sessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      this.#sessions.delete(token);
      return null;
    }
    return session;
  }

  createSession(username, request, response) {
    this.endSession(request);
    const now = Date.now();
    for (const [token, session] of this.#sessions) {
      if (session.expiresAt <= now) this.#sessions.delete(token);
    }
    const token = randomBytes(32).toString('hex');
    this.#sessions.set(token, { token, username, expiresAt: now + sessionSeconds * 1000 });
    response.setHeader('Set-Cookie', this.#cookie(token, sessionSeconds));
  }

  endSession(request, response) {
    const session = this.getSession(request);
    if (session) this.#sessions.delete(session.token);
    response?.setHeader('Set-Cookie', this.#cookie('', 0));
  }

  #cookie(value, maxAge) {
    const secure = process.env.SECURE_COOKIE === '1' ? '; Secure' : '';
    return `ruta33_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
  }
}
