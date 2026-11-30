# Taller Automotriz Ruta 33

Proyecto integrador de Programación Orientada a Eventos (IH050). Aplicación web para registrar órdenes de mantenimiento y reparación, consultar su avance, controlar cotizaciones y revisar la actividad del taller.

## Problema y objetivo

Un taller que lleva sus órdenes en hojas sueltas puede perder el historial de un automóvil o tener información distinta en recepción y en el área de trabajo. Ruta 33 asigna un folio a cada servicio y centraliza la placa, el cliente, el trabajo solicitado, el estado y el importe cotizado. El tablero actualiza el registro y los indicadores cuando cambia una orden.

## Instalación

1. Instala Node.js 24 o posterior.
2. Extrae el ZIP y abre una terminal dentro de `Taller_Ruta_33`.
3. Ejecuta `npm start` y abre [http://127.0.0.1:3000](http://127.0.0.1:3000).
4. En la primera visita, crea un usuario y una contraseña de al menos 10 caracteres desde el equipo donde corre el servidor. En las siguientes visitas, inicia sesión con esa cuenta.
5. Para desarrollo con reinicio al editar archivos, usa `npm run dev`.

SQLite está integrado en Node.js y el proyecto no usa paquetes de terceros. El servidor crea `data/workshop.sqlite` automáticamente y guarda la auditoría en `logs/audit.jsonl`. Inicia con el registro vacío. Las variables opcionales son `PORT`, `HOST`, `DB_PATH` y `LOG_DIR`. El sistema está pensado para una demostración local con una sola cuenta de administrador. La cuenta se guarda en SQLite con una contraseña derivada mediante scrypt y una sal aleatoria. La sesión dura ocho horas o hasta cerrar sesión o reiniciar Node.js. El tablero y las rutas de órdenes, auditoría, reportes y SSE requieren sesión. Si se configura un proxy HTTPS que conserva el encabezado Host, se puede activar `SECURE_COOKIE=1`. Para actualizar el proyecto y conservar órdenes, detén el servidor y conserva la carpeta `data/` de la instalación anterior.

## Arquitectura

| Capa | Responsabilidad |
|---|---|
| `src/models/` | Órdenes de servicio, validación y serialización de las entidades. |
| `src/services/` | Operaciones sobre las órdenes y ejecución del reporte. |
| `src/config/` | Esquema SQLite, conexión y constantes. |
| `src/events/` | Emisor central y suscriptores independientes de auditoría, alertas y actualizaciones. |
| `src/collections/` | Cola de escritura de auditoría y pila acotada de actividad reciente. |
| `src/workers/` | Cálculo del reporte en un hilo separado con conexión de sólo lectura. |
| `src/utils/` | Errores HTTP, JSON y escritura asíncrona de archivos. |
| `src/server.js` y `public/` | API HTTP y tablero con eventos DOM y Server-Sent Events (SSE). |

### Diagrama UML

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
    OrderService ..> ServiceOrder : crea y consulta
```

### Flujo de una modificación

```mermaid
flowchart TD
    A["Formulario web"] --> B["API HTTP"]
    B --> C["OrderService valida y guarda en SQLite"]
    C --> D["EventEmitter emite order:changed"]
    D --> E["Auditoría registra el cambio"]
    D --> F["Alerta evalúa la cotización"]
    D --> G["Suscriptor SSE notifica al tablero"]
    F --> H["EventEmitter emite order:high-estimate"]
    H --> E
    H --> G
```

La tabla `orders` tiene una llave foránea a `service_types`. Las cotizaciones se guardan como centavos enteros. El servidor emite `order:changed` después de que SQLite completa el cambio. Tanto la tabla como la gráfica se recalculan con los datos recuperados por el navegador después de recibir el evento.

## API

| Método y ruta | Operación |
|---|---|
| `GET /api/session` | Consultar el estado de la sesión y de la cuenta inicial. |
| `POST /api/setup` | Crear la primera cuenta desde el equipo local. |
| `POST /api/login` | Iniciar sesión con la cuenta de administrador. |
| `POST /api/logout` | Invalidar la sesión. Se envía un objeto JSON vacío. |
| `POST /api/orders` | Registrar una orden. |
| `GET /api/orders` | Listar órdenes. |
| `GET /api/orders/:id` | Consultar una orden. |
| `PUT /api/orders/:id` | Reemplazar los datos editables. |
| `DELETE /api/orders/:id` | Eliminar una orden. |
| `GET /api/report` | Calcular totales y desglose por estado en un worker. |
| `GET /api/activity` | Mostrar la actividad reciente de la sesión. |
| `GET /api/events` | Suscribirse a actualizaciones SSE. |

Ejemplo de cuerpo JSON para un alta o edición:

```json
{
  "customer": "María López",
  "plate": "JAL-2048",
  "description": "Diagnóstico de vibración al circular",
  "type": "repair",
  "status": "Recibido",
  "estimateCents": 1250000
}
```

## Correspondencia con la rúbrica

| Criterio | Peso | Qué revisar |
|---|---:|---|
| Arquitectura | 15% | ES Modules, capas y dependencias del flujo anterior. |
| POO | 20% | Clase abstracta, dos subclases con `extends`, métodos polimórficos, campos privados, getters/setters y colecciones `Map`, `Set`, cola y pila. |
| POE | 25% | `EventEmitter` central, suscriptores múltiples, delegación de clics en la tabla y eventos DOM de carga, teclado y foco. |
| Asincronía y errores | 10% | Lectura/escritura asíncronas de archivos, `async/await`, manejo HTTP de errores, cierre ordenado y `worker_threads`. Las consultas CRUD breves usan la API síncrona de SQLite. |
| Persistencia | 20% | CRUD relacional, cuerpos y respuestas JSON, tabla y gráfica actualizadas por SSE. |
| Git y defensa | 10% | Historial Git local con commits en inglés, `.gitignore`, guía de instalación y demostración. La publicación en GitHub y la defensa oral quedan pendientes. |

## Eventos para la defensa individual

Si el proyecto se presenta individualmente, se propone defender el evento **08, de programador**. Si es en equipo, asignen un evento distinto a cada integrante y registren sus nombres junto a los eventos elegidos.

| Evento del catálogo | Evidencia |
|---|---|
| 01. Tiempo | `setInterval` emite un heartbeat cada 15 segundos. |
| 02. Carga | `DOMContentLoaded` inicia la vista y `system:ready` marca el arranque del servidor. |
| 03. Teclado | Ctrl+S o ⌘+S envía el formulario abierto. |
| 04. Mouse | El clic en la tabla se delega para editar o eliminar. |
| 05. Foco | El campo de cotización muestra una ayuda al recibir foco y la oculta al perderlo. |
| 06. Destrucción | El cierre detiene el temporizador, termina conexiones SSE y cierra la base. |
| 08. Programador | `order:high-estimate` alerta cuando una orden nueva o editada alcanza $10,000 MXN. |
| 09. Excepción | El servidor maneja errores HTTP. Una excepción global se registra y activa un cierre ordenado. |
| 10. Transacción CRUD | `order:changed` se publica después de altas, cambios y bajas exitosos. |
| 11. Interfaz | SSE notifica a otras pestañas para actualizar el registro y la gráfica. |
| 12. Multiproceso | El hilo secundario devuelve el reporte con `postMessage` y el servidor publica `report:completed`. |

### Demostración en clase

1. Abre el tablero en dos pestañas y registra una orden de reparación de $12,500 MXN. Muestra la alerta y la actualización del gráfico en la segunda pestaña.
2. Registra un mantenimiento de $950 MXN. Compara las descripciones que generan las dos subclases y cambia una orden a **Listo**.
3. Genera el reporte. Explica cómo el servidor recibe el resultado del hilo con `message` mientras la API sigue atendiendo solicitudes.
4. Detén el servidor con Ctrl+C y reinícialo. Muestra que las órdenes siguen guardadas. Elimina una orden y revisa la entrada correspondiente en `logs/audit.jsonl`.
5. Ejecuta `git log --oneline` para mostrar el historial. Si el curso exige la URL de GitHub, agrega como remoto el repositorio elegido y publica la rama `main` con `git push -u origin main`.

Para explicar el evento 08, abre `src/events/listeners/alertListener.js`. El suscriptor recibe el cambio guardado, compara la cotización con el umbral y emite un evento separado. Auditoría y el tablero reaccionan a ese evento a través de sus propios suscriptores.
