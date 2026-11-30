import { statuses } from '../config/constants.js';
import { HttpError } from '../utils/Errors.js';

export class ServiceOrder {
  #estimateCents;
  #status;

  constructor({ id, customer, plate, description, status, estimateCents, createdAt }) {
    if (new.target === ServiceOrder) throw new TypeError('La orden requiere un tipo de servicio.');
    this.id = id;
    this.customer = this.#validateText(customer, 'El cliente', 100);
    this.plate = this.#validateText(plate, 'La placa', 16).toUpperCase();
    this.description = this.#validateText(description, 'La descripción', 500);
    this.status = status;
    this.estimateCents = estimateCents;
    this.createdAt = createdAt;
  }

  #validateText(value, label, maxLength) {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
      throw new HttpError(400, `${label} debe tener entre 1 y ${maxLength} caracteres.`);
    }
    return value.trim();
  }

  get status() { return this.#status; }

  set status(value) {
    if (!statuses.has(value)) throw new HttpError(400, 'Estado inválido.');
    this.#status = value;
  }

  get estimateCents() { return this.#estimateCents; }

  set estimateCents(value) {
    if (!Number.isSafeInteger(value) || value < 0 || value > 100000000) {
      throw new HttpError(400, 'La cotización debe estar entre $0 y $1,000,000 MXN.');
    }
    this.#estimateCents = value;
  }

  serviceDescription() {
    throw new Error('La subclase debe describir el servicio.');
  }

  toJSON() {
    return {
      id: this.id, customer: this.customer, plate: this.plate, description: this.description,
      status: this.status, estimateCents: this.estimateCents, createdAt: this.createdAt,
      type: this.type, serviceDescription: this.serviceDescription()
    };
  }
}
