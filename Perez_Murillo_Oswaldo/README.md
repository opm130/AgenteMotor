# Agentemotor — Gestión de cartera de pólizas

Prueba técnica para Desarrollador(a) Full-Stack. Reemplaza el Excel de
gestión de renovaciones de María por una aplicación que distingue, de
forma explícita, entre una póliza que todavía se puede salvar y una que
ya se perdió para siempre.

## 1. Cómo correrlo

Dos partes, dos terminales.

**Backend** (requiere Node.js 22+):

```
cd backend
npm install
npm run init-db && npm start
```

Queda escuchando en `http://localhost:3000`. `npm run init-db` aplica el
schema y siembra 13 clientes / 13 pólizas de ejemplo con fechas relativas
a "hoy", para que la demo muestre casos en los 4 estados sin importar
cuándo se corra.

**Frontend** (en otra terminal):

```
cd frontend
npm install
npm run dev
```

Abre `http://localhost:5173`. El proxy de Vite redirige todo lo que
empiece en `/api` hacia el backend en el puerto 3000 — no hace falta
configurar nada más.

> El backend usa `node:sqlite`, nativo de Node 22+, sin compilación ni
> dependencias externas. Si por algún motivo no está disponible, cae
> automáticamente a `better-sqlite3` y luego a `node-sqlite3-wasm` (ver
> `backend/src/db/connection.js`) — no debería ser necesario en una
> máquina con Node 22+ normal.

## 2. Decisiones de diseño que tomé y por qué

**El estado de una póliza no se guarda en la base de datos.** La tabla
`polizas` solo tiene `fecha_vencimiento`. Los cuatro estados (`vigente`,
`por_vencer`, `vencida_recuperable`, `vencida_perdida`) se calculan en el
frontend, en una sola función pura (`domain/policyStatus.js`), a partir de
esa fecha y la fecha de hoy. La razón: un estado derivado del tiempo que
se guarda como columna estática necesita algo que lo mantenga
sincronizado (un cron, un trigger), y si ese proceso falla, el sistema le
puede mentir a María sobre exactamente el dato que más le importa. Prefiero
una sola fuente de verdad, aunque cueste una capa de cálculo en el cliente.

**Una sola cola de urgencia, no bandejas separadas por estado.** Las
pólizas `por_vencer` y `vencida_recuperable` se ordenan juntas por una
métrica continua (`urgencyRank`) que mide qué tan cerca está cada una de
pasar a `vencida_perdida` — sin importar si ya venció o no. Esto viene
directo del objetivo del proyecto: que ninguna póliza llegue nunca a
perderse. Separar la cola en bandejas por estado le habría dejado a María
la carga de decidir cuál revisar primero; el sistema se la quita.

**`vencida_perdida` es un registro de fallas, no una bandeja de trabajo.**
Es la única categoría sin acciones disponibles (sin checkbox, sin gauge de
urgencia) y vive en un componente visualmente distinto (`LostLog`). Si
esa lista crece, es la señal de que el sistema está fallando en su
propósito — se ve y se siente así a propósito.

**Tres endpoints de negocio explícitos, no un `PATCH` genérico.**
`contactar`, `declinar` y `renovar` son verbos con semántica de negocio
propia. `renovar`, en particular, no es solo "cambiar una fecha": reinicia
`contactada` y `declinada` en la misma operación, porque un ciclo nuevo
empieza sin contacto previo. Esa regla vive explícita en código
(`polizaService.js`), no escondida en un trigger SQL, para que sea
testeable y visible.

**Arquitectura Presentational/Container en el frontend, con DRY real.**
Todos los componentes en `components/presentational/` son puros (props →
JSX, sin estado ni fetch). `Dashboard.jsx` es el único contenedor.
`usePolicies` es el único punto donde se cruzan datos (`api/`) y reglas
de negocio (`domain/`). Ningún componente recalcula fechas ni umbrales por
su cuenta — todos consumen el resultado de `computePolicyStatus()`.

**SQLite con fallback en cascada de drivers.** El entorno donde construí
este proyecto bloqueaba la compilación nativa de `better-sqlite3` (no
podía descargar los headers de compilación). En vez de comprometer la
elección de stack para producción, `connection.js` intenta `node:sqlite`
(nativo de Node 22+) primero, luego `better-sqlite3`, y por último
`node-sqlite3-wasm` como red de seguridad universal, con un adaptador que
normaliza las pequeñas diferencias de API entre ellos. En una máquina
normal con Node 22+, esto ni se nota: simplemente usa `node:sqlite`.

## 3. Qué dejé fuera y por qué

- **Autenticación.** Alcance de un solo asesor (María); no aporta nada a
  la demostración del problema central y consume tiempo que vale más en
  la regla de negocio. Extender a multi-asesor solo requiere un
  `asesor_id` en `clientes`.
- **Control de renovación en la interfaz.** El backend soporta
  completamente `POST /api/polizas/:id/renovar`, probado con tests, pero
  no construí el formulario en el frontend para dispararlo desde la
  pantalla. Es la pieza más importante que falta para que el flujo
  "contactar → cliente confirma → renovar" sea operable de principio a
  fin sin salir de la UI. Decisión explícita de tiempo, documentada
  también en `spec.md`.
- **Bitácora de contactos con notas.** Un booleano `contactada` es una
  simplificación de la queja real de María ("pierdo el contexto de qué le
  ofrecí a quién"). Una tabla de bitácora con fecha + nota por intento la
  resolvería mejor, pero no entraba en el tiempo estimado.
- **Paginación.** Con 280 clientes para un solo asesor no era necesaria
  para esta prueba, pero sí antes de producción real.

## 4. Si esto fuera a producción mañana, qué le falta

- El control de renovación en la UI (arriba).
- Paginación y, probablemente, búsqueda/filtro por nombre de cliente —
  280 pólizas en una sola tabla sin paginar empieza a ser incómodo de
  recorrer visualmente.
- Autenticación y autorización por asesor (multi-tenant).
- Migrar de SQLite a un motor cliente-servidor (Postgres) si el volumen
  de escrituras concurrentes crece — SQLite serializa escrituras, lo cual
  es razonable para un asesor pero no para los 500 intermediarios que
  menciona el contexto de Agentemotor.
- Notificaciones proactivas (email/SMS) cuando una póliza entra a
  `por_vencer`, en vez de depender de que María abra el dashboard a
  tiempo — hoy el sistema es pull, no push.
- Un proceso de auditoría/log de cambios sobre `contactada`/`declinada`/
  `fecha_vencimiento`, útil para resolver disputas ("¿de verdad la
  contacté el lunes?").

## 5. Tiempo aproximado

El desarrollo se hizo en una sola sesión extendida de conversación con
Claude, cubriendo planeación, frontend completo, diseño de base de datos,
backend completo con CRUD, conexión frontend-backend, y documentación.
Una parte no trivial del tiempo (documentado honestamente en
`ai_history/05_implementacion_backend.md`) se fue en resolver un problema
de entorno específico de este sandbox de desarrollo (compilación nativa
de `better-sqlite3` bloqueada por restricciones de red), no en lógica de
negocio — en una máquina de desarrollo normal esa parte no debería tomar
más de unos minutos.

## 6. Qué mejoraría de esta prueba técnica

Pediría explícitamente, junto con el enunciado, un ejemplo concreto (aunque
sea ficticio) de cómo se ve hoy el Excel de María — columnas reales,
algún caso límite real que le haya hecho perder un cliente. El enunciado
da el contexto de negocio muy bien narrado, pero un artefacto visual del
problema actual (aunque sea inventado) ayuda a calibrar mejor qué tan
literal debe ser la migración de columnas y evita que el candidato tenga
que inventar de cero supuestos sobre detalles que probablemente sí le
importan al evaluador (por ejemplo, si María también necesita ver el ramo de
la póliza, el valor de la prima, o solo la fecha).

## Video

https://youtu.be/lseRwrELJ2E

---

## Estructura del repositorio

```
.
├── spec.md
├── README.md                 (este archivo)
├── code_review.md
├── ai_history/
├── backend/
│   ├── src/
│   │   ├── app.js
│   │   ├── db/                (connection.js, schema.sql, init.js)
│   │   ├── services/          (clienteService.js, polizaService.js)
│   │   └── routes/            (clientes.js, polizas.js)
│   ├── tests/
│   └── server.js
└── frontend/
    ├── src/
    │   ├── domain/              (policyStatus.js — única fuente de verdad)
    │   ├── api/                  (policiesApi.js)
    │   ├── hooks/                (usePolicies.js)
    │   ├── components/
    │   │   ├── presentational/   (componentes puros)
    │   │   └── Dashboard.jsx     (contenedor)
    │   └── styles/
    └── tests/
```
