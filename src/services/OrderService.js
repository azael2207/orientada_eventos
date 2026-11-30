import { MaintenanceOrder } from '../models/MaintenanceOrder.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { HttpError } from '../utils/Errors.js';
import { events } from '../config/constants.js';

const orderTypes = new Map([
  ['maintenance', MaintenanceOrder],
  ['repair', RepairOrder]
]);

export class OrderService {
  #db;
  #bus;

  constructor(db, bus) {
    this.#db = db;
    this.#bus = bus;
  }

  #build(data) {
    const Order = orderTypes.get(data.type);
    if (!Order) throw new HttpError(400, 'Tipo de servicio inválido.');
    return new Order(data);
  }

  list() {
    return this.#db.prepare('SELECT * FROM orders ORDER BY id DESC').all()
      .map(row => this.#build(row));
  }

  get(id) {
    const row = this.#db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    if (!row) throw new HttpError(404, 'Orden no encontrada.');
    return this.#build(row);
  }

  create(data) {
    const order = this.#build({ ...data, createdAt: new Date().toISOString() });
    const result = this.#db.prepare(`
      INSERT INTO orders (customer, plate, description, type, status, estimateCents, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(order.customer, order.plate, order.description, order.type, order.status,
      order.estimateCents, order.createdAt);
    order.id = Number(result.lastInsertRowid);
    this.#notify('created', order);
    return order;
  }

  update(id, data) {
    const previous = this.get(id);
    const order = this.#build({ ...data, id, createdAt: previous.createdAt });
    this.#db.prepare(`
      UPDATE orders SET customer = ?, plate = ?, description = ?, type = ?, status = ?,
        estimateCents = ? WHERE id = ?
    `).run(order.customer, order.plate, order.description, order.type, order.status,
      order.estimateCents, id);
    this.#notify('updated', order);
    return order;
  }

  remove(id) {
    const order = this.get(id);
    this.#db.prepare('DELETE FROM orders WHERE id = ?').run(id);
    this.#notify('deleted', order);
  }

  #notify(action, order) {
    this.#bus.emit(events.changed, { action, order: order.toJSON() });
  }
}
