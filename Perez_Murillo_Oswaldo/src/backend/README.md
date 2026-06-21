# Agentemotor — Backend

API REST en Node.js + Express + SQLite para la gestión de cartera de pólizas.

## Cómo correrlo

```
npm install
npm run init-db
npm start
```

El servidor queda en `http://localhost:3000`. Health check: `GET /api/health`.

> Requiere **Node.js 22+** (usa `node:sqlite`, built-in, sin compilación nativa).
> Si por algún motivo no está disponible, el código cae automáticamente a
> `better-sqlite3` y luego a `node-sqlite3-wasm` — ver `src/db/connection.js`.

## Tests

```
npm test
```

## Endpoints principales

- `GET /api/polizas` — todas las pólizas con datos del cliente (JOIN incluido)
- `GET /api/clientes` — todos los clientes
- `POST /api/polizas/:id/contactar` — `{ contactada: true|false }`
- `POST /api/polizas/:id/declinar` — `{ declinada: true|false }`
- `POST /api/polizas/:id/renovar` — `{ fecha_vencimiento: "YYYY-MM-DD" }` (reinicia contactada y declinada)
- CRUD completo también disponible en `/api/clientes` y `/api/polizas` (GET, POST, PATCH, DELETE)

## Estructura

```
src/
├── app.js              # factory de Express
├── db/
│   ├── connection.js    # única fuente de conexión a SQLite (con fallback en cascada)
│   ├── schema.sql        # las dos tablas: clientes, polizas
│   └── init.js           # aplica schema + siembra datos de ejemplo
├── services/             # lógica de negocio + acceso a datos
└── routes/                # endpoints REST, validación de entrada
```

El estado de una póliza (vigente/por_vencer/vencida_recuperable/vencida_perdida)
**no se guarda en la base de datos**. Se calcula en el frontend a partir de
`fecha_vencimiento`, igual que ya estaba implementado en `domain/policyStatus.js`.
Esto evita tener la misma regla de negocio duplicada en dos capas que se
puedan desincronizar.
