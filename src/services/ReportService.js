import { Worker } from 'node:worker_threads';
import { events } from '../config/constants.js';

export function generateReport(path, bus) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/HeavyWorker.js', import.meta.url), {
      workerData: { path }
    });
    worker.once('message', report => {
      bus.emit(events.report, { orderCount: report.totals.count });
      resolve(report);
    });
    worker.once('error', reject);
    worker.once('exit', code => reject(new Error(`El worker terminó sin entregar el reporte (${code}).`)));
  });
}
