# 05 — Implementación del backend

---

## Cambio de stack: Flask → Node/Express

Claude había empezado a instalar Flask (`requirements.txt`,
`pip install flask`) cuando el usuario interrumpe:

**Usuario:** "Hagamos el CRUD con nodeque manejo mejor"

**Claude:** cambia de stack sin fricción. Limpia los restos de Flask
(`requirements.txt`, intento de `db/init_db.py` en Python) y arranca con
Node + Express + `better-sqlite3` (API síncrono, más simple que el
`sqlite3` basado en callbacks). Diseña la estructura:
`src/db/`, `src/routes/`, `src/services/`, con `app.js` (factory de
Express) separado de `server.js` (arranque) para que los tests puedan
importar la app sin levantar el puerto.

---

## Turno — Decisión de alcance del CRUD

**Claude** pregunta si el backend debe exponer solo lo que el frontend usa
hoy, o CRUD completo para clientes y pólizas.

**Usuario:** "debido a que sqlite trabaja desde el back hagamoslo de una
vez" → CRUD completo.

Construye: `clienteService.js`, `polizaService.js` (con las 3 acciones de
negocio explícitas: `setContactada`, `setDeclinada`, `renovarPoliza` — esta
última reinicia `contactada` y `declinada` en el mismo `UPDATE`, como
regla de negocio en código, no en trigger SQL), `routes/clientes.js`,
`routes/polizas.js`, y 6 tests de `polizaService` sobre el caso más
crítico (que `renovarPoliza` reinicie correctamente los booleanos).

---

## La saga de `better-sqlite3`: tres intentos de solución

**Problema:** `npm install` falla compilando `better-sqlite3` —
`node-gyp` necesita descargar headers de compilación desde `nodejs.org`,
que está bloqueado en este entorno sandbox (no es un problema del código,
es una restricción de red del entorno de desarrollo).

**Intento 1 — `node-sqlite3-wasm`** (puro JS, sin compilación nativa).
Funciona para operaciones básicas, pero aparecen tres problemas en
cascada al correr los tests con `vitest`:

1. El API de `node-sqlite3-wasm` espera parámetros como array
   (`.run([a,b,c])`), distinto del API spread que usa `better-sqlite3`
   (`.run(a,b,c)`) — primer error: `Database is not a constructor`,
   resuelto inspeccionando el export real del paquete.
2. `database is locked` entre tests: WAL mode deja archivos `-wal`/`-shm`
   que la librería no libera bien al cerrar y reabrir la conexión dentro
   del mismo proceso de test. Se prueban varias mitigaciones (BD temporal
   en `/tmp`, `pool: 'forks'` y `pool: 'vmForks'` en vitest, desactivar
   WAL en modo test) hasta aislar la causa: el patrón correcto es abrir la
   conexión **una sola vez** por proceso de test y limpiar datos con
   `DELETE` en lugar de cerrar/reabrir entre cada test.
3. `NOT NULL constraint failed` en inserts que dependían de un valor
   `DEFAULT` de la columna — `node-sqlite3-wasm` no completa los defaults
   igual que otros drivers; se resuelve pasando el valor explícitamente
   siempre desde el código (`tipo ?? 'Auto'`).

**Intento 2 — descubrimiento de `node:sqlite`.** Se verifica que el Node
22 del entorno trae un módulo SQLite nativo built-in
(`import { DatabaseSync } from 'node:sqlite'`), sin ninguna dependencia
externa ni compilación. Funciona de inmediato en pruebas aisladas.

**Solución final — fallback en cascada en `connection.js`:** se intenta
`node:sqlite` primero (Node 22+, sin dependencias), luego
`better-sqlite3` (producción, si está compilado), y por último
`node-sqlite3-wasm` (fallback universal). Para que los servicios no
necesiten saber cuál está activo, se agrega un pequeño adaptador que
normaliza el API de `node-sqlite3-wasm` (que usa arrays) al estilo spread
que usan los otros dos. Con esto: 6/6 tests pasando de forma estable, y
el servidor probado end-to-end (health check, GET con JOIN,
contactar/declinar/renovar, 404) en una sola invocación atómica para
evitar el problema de que los procesos en background no persisten entre
llamadas de herramienta separadas en este entorno.

Se documenta en el `README.md` del backend que en una máquina normal con
Node 22+ no hace falta tocar nada de esto — `node:sqlite` simplemente
funciona, y el fallback es solo una red de seguridad para entornos
restringidos como este sandbox.

Al final de este bloque se descubren y eliminan restos del intento
original con Flask (`config.py`, una carpeta `db/` duplicada con
`init_db.py` en Python) que habían quedado sin limpiar tras el cambio de
stack.
