# Route 33 Auto Repair Shop

Capstone project for Event-Driven Programming (IH050). Route 33 is a web application for recording maintenance and repair orders, tracking their progress, managing estimates, and reviewing shop activity.

## Problem and objective

A shop that relies on paper work orders can lose a vehicle's service history or end up with inconsistent records between reception and the service bay. Route 33 assigns an order number to each job and records the license plate, customer, requested work, status, and estimated cost in one place. The dashboard updates the order list and its metrics whenever an order changes.

## Getting started

1. Install Node.js 24 or later.
2. Clone this repository and open a terminal in the folder that contains `package.json`.
3. Run `npm start`. If PowerShell blocks `npm.ps1` on Windows, run `npm.cmd start`.
4. Open [http://127.0.0.1:3000](http://127.0.0.1:3000). On the first visit, use the computer running the server to create an administrator account with a password of at least 10 characters. Use that account to sign in on later visits.
5. For development with automatic restarts when files change, run `npm run dev`.

SQLite ships with Node.js, and the project has no third-party dependencies. The server creates `data/workshop.sqlite` and writes audit entries to `logs/audit.jsonl`. A fresh installation starts with an empty order list. Optional environment variables are `PORT`, `HOST`, `DB_PATH`, and `LOG_DIR`.

This project is designed for a local demonstration with one administrator account. SQLite stores a password hash derived with scrypt and a random salt. Sessions expire after eight hours, at sign-out, or when Node.js restarts. The dashboard, order API, activity log, reports, and live event stream require a session. If an HTTPS proxy preserves the Host header, you can set `SECURE_COOKIE=1`. To keep existing orders when updating the project, stop the server and keep the previous installation's `data/` directory.

## Architecture

| Layer | Responsibility |
|---|---|
| `src/models/` | Service order entities, validation, and serialization. |
| `src/services/` | Order operations, authentication, and report execution. |
| `src/config/` | SQLite schema, database connection, and constants. |
| `src/events/` | Central event emitter and independent subscribers for auditing, alerts, and live updates. |
| `src/collections/` | Audit write queue and bounded stack for recent activity. |
| `src/workers/` | Report calculation on a separate thread with a read-only database connection. |
| `src/utils/` | HTTP errors, JSON serialization, and asynchronous file writes. |
| `src/server.js` and `public/` | HTTP API and dashboard with DOM events and Server-Sent Events (SSE). |

### UML class diagram

```mermaid
classDiagram
    class ServiceOrder {
        <<abstract>>
        -estimateCents
        -status
        +serviceDescription()
        +toJSON()
    }
    class MaintenanceOrder {
        +serviceDescription()
    }
    class RepairOrder {
        +serviceDescription()
    }
    class OrderService {
        +create(data)
        +get(id)
        +list()
        +update(id, data)
        +remove(id)
    }
    ServiceOrder <|-- MaintenanceOrder
    ServiceOrder <|-- RepairOrder
    OrderService ..> ServiceOrder : creates and retrieves
```

### Order update flow

```mermaid
flowchart TD
    A["Web form"] --> B["HTTP API"]
    B --> C["OrderService validates and writes to SQLite"]
    C --> D["EventEmitter emits order:changed"]
    D --> E["Audit listener records the change"]
    D --> F["Alert listener checks the estimate"]
    D --> G["SSE listener updates the dashboard"]
    F --> H["EventEmitter emits order:high-estimate"]
    H --> E
    H --> G
```

The `orders` table has a foreign key to `service_types`. Estimates are stored as integer cents. The server emits `order:changed` after SQLite completes the write. When the dashboard receives the event, it fetches current data and updates the table and chart.

## API

| Method and route | Operation |
|---|---|
| `GET /api/session` | Check the current session and whether initial account setup is required. |
| `POST /api/setup` | Create the first administrator account from the local computer. |
| `POST /api/login` | Sign in with the administrator account. |
| `POST /api/logout` | Invalidate the session. Send an empty JSON object. |
| `POST /api/orders` | Create a service order. |
| `GET /api/orders` | List service orders. |
| `GET /api/orders/:id` | Retrieve one service order. |
| `PUT /api/orders/:id` | Replace the editable order fields. |
| `DELETE /api/orders/:id` | Delete a service order. |
| `GET /api/report` | Compute totals and a breakdown by status on a worker thread. |
| `GET /api/activity` | Retrieve recent session activity. |
| `GET /api/events` | Subscribe to live updates over SSE. |

Example JSON body for creating or updating an order. The running application uses Spanish status values, so keep `"Recibido"` as shown.

```json
{
  "customer": "Maria Lopez",
  "plate": "JAL-2048",
  "description": "Diagnose vibration while driving",
  "type": "repair",
  "status": "Recibido",
  "estimateCents": 1250000
}
```

## Rubric checklist

| Criterion | Weight | Evidence |
|---|---:|---|
| Architecture | 15% | ES modules, separate layers, and dependencies shown in the diagrams. |
| Object-oriented programming | 20% | Abstract base class, two subclasses using `extends`, polymorphic methods, private fields, getters and setters, and collections including `Map`, `Set`, a queue, and a stack. |
| Event-driven programming | 25% | Central `EventEmitter`, multiple subscribers, delegated table clicks, and DOM events for page load, keyboard input, and focus. |
| Asynchronous operations and error handling | 10% | Asynchronous file operations, `async/await`, HTTP error handling, graceful shutdown, and `worker_threads`. Short CRUD queries use SQLite's synchronous API. |
| Persistence | 20% | Relational CRUD, JSON requests and responses, and table and chart updates over SSE. |
| Git and presentation | 10% | English commit messages, `.gitignore`, installation instructions, and a live demonstration guide. |

## Events for the individual presentation

For an individual presentation, the suggested event is **08, Custom event**. For a group presentation, assign a different event to each team member and record who will present it.

| Catalog event | Evidence |
|---|---|
| 01. Timer | `setInterval` sends a heartbeat every 15 seconds. |
| 02. Load | `DOMContentLoaded` initializes the dashboard, and `system:ready` signals server startup. |
| 03. Keyboard | Ctrl+S or Command+S submits the open form. |
| 04. Mouse | A delegated click handler on the table edits or deletes orders. |
| 05. Focus | The estimate field shows help when it gains focus and hides it when it loses focus. |
| 06. Cleanup | Shutdown clears the timer, ends SSE streams, and closes the database. |
| 08. Custom event | `order:high-estimate` fires when a new or updated order reaches MXN $10,000. |
| 09. Exception | The server handles HTTP errors. An uncaught exception is logged and triggers a graceful shutdown. |
| 10. CRUD transaction | `order:changed` fires after a successful create, update, or delete operation. |
| 11. Interface | SSE notifies other tabs so they can refresh the order list and chart. |
| 12. Multiprocessing | The worker thread returns the report with `postMessage`, and the server emits `report:completed`. |

### Live demonstration

1. Sign in, open the dashboard in two tabs, and create a repair order estimated at MXN $12,500. Show the alert and chart update in the second tab.
2. Create a maintenance order for MXN $950. Compare the descriptions produced by the two subclasses and change one order's status to **Listo** (Ready).
3. Generate a report. Explain how the server receives the worker's result through a `message` event while the API continues handling requests.
4. Stop the server with Ctrl+C, restart it, and sign in again. Show that the orders are still there. Delete a test order and show its entry in `logs/audit.jsonl`.
5. Open the GitHub commit history or run `git log --oneline` in a local clone to show the changes.

To explain event 08, open `src/events/listeners/alertListener.js`. The subscriber receives the saved change, compares the estimate with the threshold, and emits a separate event. The audit log and dashboard each respond through their own subscriber.
