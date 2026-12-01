# Order API examples

The examples use the Fetch API in the browser console while signed in to the
local dashboard. The browser includes the session cookie on same-origin
requests. Use a disposable order for this walkthrough.

```js
const headers = { 'Content-Type': 'application/json' };
const order = {
  customer: 'Demo Customer',
  plate: 'JAL-2048',
  description: 'Inspect vibration',
  type: 'repair',
  status: 'Recibido',
  estimateCents: 95000
};

const created = await fetch('/api/orders', {
  method: 'POST', headers, body: JSON.stringify(order)
});
const { id } = await created.json(); // 201 Created
const url = `/api/orders/${id}`;

const retrieved = await fetch(url);
console.log(await retrieved.json()); // 200 OK

const updated = await fetch(url, {
  method: 'PUT', headers, body: JSON.stringify({ ...order, status: 'Listo' })
});
console.log(await updated.json()); // 200 OK

const removed = await fetch(url, { method: 'DELETE' });
console.log(removed.status); // 204 No Content
```
