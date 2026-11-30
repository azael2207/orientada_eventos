import { ServiceOrder } from './ServiceOrder.js';

export class MaintenanceOrder extends ServiceOrder {
  get type() { return 'maintenance'; }

  serviceDescription() {
    return 'Mantenimiento preventivo';
  }
}
