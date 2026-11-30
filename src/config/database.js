import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export async function openDatabase(path) {
  await mkdir(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS service_types (
      code TEXT PRIMARY KEY,
      label TEXT NOT NULL
    ) STRICT;

    INSERT OR IGNORE INTO service_types VALUES
      ('maintenance', 'Mantenimiento preventivo'),
      ('repair', 'Diagnóstico y reparación');

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer TEXT NOT NULL,
      plate TEXT NOT NULL,
      description TEXT NOT NULL,
      type TEXT NOT NULL REFERENCES service_types(code),
      status TEXT NOT NULL CHECK(status IN ('Recibido', 'En proceso', 'Listo', 'Entregado')),
      estimateCents INTEGER NOT NULL CHECK(estimateCents BETWEEN 0 AND 100000000),
      createdAt TEXT NOT NULL
    ) STRICT;
  `);
  return db;
}
