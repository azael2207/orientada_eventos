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

## Audit entries

Successful inserts, updates, and deletions emit `order:changed`. To find the
matching audit entries, open `logs/audit.jsonl` in VS Code and search for the
record's numeric ID. Each change entry includes `at`, `event`, and a `data`
object with the action, order ID, and status. The actions are `created`,
`updated`, and `deleted`.

The log stores order IDs and statuses. To see the current order details,
retrieve the order from the dashboard or the order API before deleting it.
