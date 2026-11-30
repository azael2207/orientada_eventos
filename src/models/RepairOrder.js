import { ServiceOrder } from './ServiceOrder.js';

export class RepairOrder extends ServiceOrder {
  get type() { return 'repair'; }

  serviceDescription() {
    return 'Diagnóstico y reparación';
  }
}
