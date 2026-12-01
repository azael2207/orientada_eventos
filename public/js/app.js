const get = id => document.getElementById(id);
const form = get('order-form');
const editor = get('editor');
const estimate = form.elements.estimate;
const ordersBody = get('orders');
const money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const time = new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'short' });
const statuses = ['Recibido', 'En proceso', 'Listo', 'Entregado'];
const actionLabels = { created: 'Alta de orden', updated: 'Edición de orden', deleted: 'Baja de orden' };
let orders = [];
let editingId = null;
let refreshVersion = 0;
let saving = false;

async function api(path, options = {}) {
  const response = await fetch(path, options);
  if (response.status === 401) {
    location.replace('/login');
    throw new Error('La sesión terminó.');
  }
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Ocurrió un error.');
  return data;
}

function message(text) {
  const notice = get('notice');
  notice.textContent = text;
  notice.hidden = !text;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderOrders() {
  const selected = get('filter').value;
  const query = get('search').value.trim().replace(/^#/, '').toLocaleLowerCase('es-MX');
  const visible = orders.filter(order => {
    const fields = [order.customer, order.plate, String(order.id)];
    return (!selected || order.status === selected) &&
      fields.some(field => field.toLocaleLowerCase('es-MX').includes(query));
  });
  ordersBody.replaceChildren();
  if (!visible.length) {
    let emptyMessage = 'Aún no hay órdenes. Usa «+ Nueva orden» para registrar la primera.';
    if (query || selected) {
      emptyMessage = 'No hay órdenes que coincidan. Cambia la búsqueda o el filtro de estado.';
    }
    const cell = element('td', emptyMessage);
    cell.colSpan = 5;
    ordersBody.appendChild(element('tr')).append(cell);
    return;
  }

  for (const order of visible) {
    const row = element('tr');
    const vehicle = element('td', `#${order.id} · ${order.plate}`);
    vehicle.append(element('small', order.description));
    const service = element('td', order.customer);
    service.append(element('small', order.serviceDescription));
    const state = element('td');
    const badge = element('span', order.status, 'badge');
    badge.dataset.status = order.status;
    state.append(badge);
    const actions = element('td');
    for (const [action, label, style] of [['edit', 'Editar', 'secondary'], ['remove', 'Eliminar', 'danger']]) {
      const button = element('button', label, style);
      button.dataset.action = action;
      button.dataset.id = order.id;
      button.setAttribute('aria-label', `${label} orden ${order.id}`);
      actions.append(button);
    }
    row.append(vehicle, service, state, element('td', money.format(order.estimateCents / 100)), actions);
    ordersBody.append(row);
  }
}

function renderMetrics() {
  const counts = new Map(statuses.map(status => [status, 0]));
  let total = 0;
  for (const order of orders) {
    counts.set(order.status, counts.get(order.status) + 1);
    total += order.estimateCents;
  }

  get('count').textContent = orders.length;
  get('pending').textContent = orders.length - counts.get('Entregado');
  get('total').textContent = money.format(total / 100);
  const chart = get('chart');
  chart.replaceChildren();
  for (const [status, count] of counts) {
    const row = element('div', undefined, 'chart-row');
    const label = element('div', undefined, 'chart-label');
    label.append(element('span', status), element('strong', count));
    const track = element('div', undefined, 'chart-track');
    const fill = element('span');
    fill.style.width = `${orders.length ? 100 * count / orders.length : 0}%`;
    track.append(fill);
    row.append(label, track);
    chart.append(row);
  }
}

function activityLabel({ event, data }) {
  switch (event) {
    case 'order:changed': return `${actionLabels[data.action]} #${data.id} · ${data.status}`;
    case 'order:high-estimate': return `Cotización alta para la orden #${data.id}`;
    case 'report:completed': return `Reporte generado (${data.orderCount} órdenes)`;
    case 'system:ready': return 'Sistema iniciado';
    default: return event;
  }
}

async function refresh() {
  const version = ++refreshVersion;
  try {
    const [list, entries] = await Promise.all([api('/api/orders'), api('/api/activity')]);
    if (version !== refreshVersion) return;
    orders = list;
    renderOrders();
    renderMetrics();
    get('activity').replaceChildren(...entries.slice(0, 8).map(entry =>
      element('li', `${time.format(new Date(entry.at))} · ${activityLabel(entry)}`)
    ));
  } catch (error) {
    if (version === refreshVersion) message(error.message);
  }
}

function openEditor(order) {
  editingId = order?.id ?? null;
  form.reset();
  get('form-error').hidden = true;
  get('estimate-hint').hidden = true;
  get('editor-title').textContent = order ? `Editar orden #${order.id}` : 'Nueva orden';
  if (order) {
    for (const key of ['customer', 'plate', 'type', 'description', 'status']) {
      form.elements.namedItem(key).value = order[key];
    }
    estimate.value = (order.estimateCents / 100).toFixed(2);
  }
  editor.showModal();
}

async function save(event) {
  event.preventDefault();
  if (saving) return;
  const payload = Object.fromEntries(new FormData(form));
  payload.estimateCents = Math.round(Number(payload.estimate) * 100);
  delete payload.estimate;
  const errorBox = get('form-error');
  const submit = form.querySelector('[type=submit]');
  saving = true;
  submit.disabled = true;
  get('cancel').disabled = true;
  errorBox.hidden = true;
  try {
    await api(editingId ? `/api/orders/${editingId}` : '/api/orders', {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    editor.close();
    await refresh();
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.hidden = false;
  } finally {
    saving = false;
    submit.disabled = false;
    get('cancel').disabled = false;
  }
}

async function initialize() {
  try {
    const { username } = await api('/api/session');
    if (!username) {
      location.replace('/login');
      return;
    }
    get('session-user').textContent = username;
  } catch (error) {
    message(error.message);
    return;
  }

  get('logout').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await api('/api/logout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
      });
      location.replace('/login');
    } catch (error) {
      message(error.message);
      button.disabled = false;
    }
  });
  get('new-order').addEventListener('click', () => openEditor());
  get('cancel').addEventListener('click', () => editor.close());
  editor.addEventListener('cancel', event => {
    if (saving) event.preventDefault();
  });
  get('filter').addEventListener('change', renderOrders);
  get('search').addEventListener('input', renderOrders);
  form.addEventListener('submit', save);
  estimate.addEventListener('focus', () => { get('estimate-hint').hidden = false; });
  estimate.addEventListener('blur', () => { get('estimate-hint').hidden = true; });
  document.addEventListener('keydown', event => {
    if (editor.open && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  ordersBody.addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const id = Number(button.dataset.id);
    if (button.dataset.action === 'remove' && !confirm(`¿Eliminar la orden #${id}?`)) return;
    button.disabled = true;
    try {
      if (button.dataset.action === 'edit') {
        const order = await api(`/api/orders/${id}`);
        if (!editor.open) openEditor(order);
      } else {
        await api(`/api/orders/${id}`, { method: 'DELETE' });
        await refresh();
      }
    } catch (error) {
      message(error.message);
    } finally {
      button.disabled = false;
    }
  });

  get('report').addEventListener('click', async event => {
    const button = event.currentTarget;
    const result = get('report-result');
    button.disabled = true;
    result.hidden = false;
    result.textContent = 'Calculando…';
    try {
      const { totals } = await api('/api/report');
      result.textContent = `${totals.count} órdenes. Cotización promedio de ${money.format(totals.averageCents / 100)}.`;
      await refresh();
    } catch (error) {
      result.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  const connection = get('connection');
  const stream = new EventSource('/api/events');
  stream.addEventListener('open', () => {
    connection.textContent = 'En vivo';
    void refresh();
  });
  stream.addEventListener('error', async () => {
    connection.textContent = 'Reconectando…';
    try {
      const { username } = await api('/api/session');
      if (!username) location.replace('/login');
    } catch {
      // EventSource vuelve a intentar cuando se recupera la conexión.
    }
  });
  stream.addEventListener('order:changed', refresh);
  stream.addEventListener('order:high-estimate', event => {
    const { id, estimateCents } = JSON.parse(event.data);
    message(`Orden #${id} · Cotización alta de ${money.format(estimateCents / 100)}.`);
  });
  stream.addEventListener('system:heartbeat', event => {
    const { at } = JSON.parse(event.data);
    connection.textContent = `En vivo · ${new Date(at).toLocaleTimeString('es-MX')}`;
  });
  void refresh();
}

document.addEventListener('DOMContentLoaded', initialize);

window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
