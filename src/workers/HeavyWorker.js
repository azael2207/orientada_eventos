import { DatabaseSync } from 'node:sqlite';
import { parentPort, workerData } from 'node:worker_threads';

const db = new DatabaseSync(workerData.path, { readOnly: true });
try {
  db.exec('PRAGMA busy_timeout = 5000; BEGIN');
  const totals = db.prepare(`
    SELECT COUNT(*) AS count, COALESCE(SUM(estimateCents), 0) AS estimateCents,
      COALESCE(ROUND(AVG(estimateCents)), 0) AS averageCents
    FROM orders
  `).get();
  const byStatus = db.prepare(`
    SELECT status, COUNT(*) AS count, SUM(estimateCents) AS estimateCents
    FROM orders GROUP BY status ORDER BY status
  `).all();
  db.exec('COMMIT');
  parentPort.postMessage({ totals, byStatus });
} finally {
  db.close();
}
