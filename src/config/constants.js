export const events = Object.freeze({
  ready: 'system:ready',
  changed: 'order:changed',
  alert: 'order:high-estimate',
  report: 'report:completed',
  heartbeat: 'system:heartbeat',
  cleanup: 'system:cleanup'
});

export const statuses = new Set(['Recibido', 'En proceso', 'Listo', 'Entregado']);
export const HIGH_ESTIMATE_CENTS = 1000000;
