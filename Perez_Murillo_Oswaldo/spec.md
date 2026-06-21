# spec.md — Agentemotor: Gestión de cartera de pólizas

## Cómo entendí el problema

María gestiona la renovación de pólizas de auto de 280 clientes en un
Excel que se rompe, se duplica y le hace perder contexto de qué le ofreció
a cada cliente. El síntoma más caro de ese problema no es la incomodidad
del Excel en sí: es que **pierde 5-10 clientes al mes** porque una póliza
vence sin que ella se dé cuenta a tiempo, y el cliente se va con otro
intermediario.

El dato regulatorio que cambia todo el diseño: en Colombia, una póliza de
auto vencida puede renovarse por el mismo intermediario hasta 30 días
después del vencimiento, sin perder el historial ni tratarse como nueva
contratación. Después de esos 30 días, el asesor compite con cualquier
otro intermediario por ese cliente. Esto significa que "vencida hace 5
días" y "vencida hace 35 días" no son una diferencia de grado — son dos
estados de negocio completamente distintos, uno recuperable y otro
perdido para siempre.

Por eso, la pregunta que guio todo el diseño no fue "¿cómo muestro una
lista de pólizas?" sino: **¿cómo hago que ninguna póliza llegue nunca al
estado de perdida?** El sistema no es un visor de datos, es una
herramienta de prevención activa contra un reloj que corre en silencio.

## Qué decidí construir y qué dejé fuera

### Construido

- **Modelo de 4 estados**, no 2 ni 3: `vigente`, `por_vencer` (5 días
  antes del vencimiento), `vencida_recuperable` (dentro de la ventana de
  30 días post-vencimiento) y `vencida_perdida` (fuera de la ventana). Sin
  esta distinción, el sistema no puede prevenir lo que se supone que debe
  prevenir.
- **Una sola cola de urgencia ordenada por una métrica continua**
  (`urgencyRank`), que cruza `por_vencer` y `vencida_recuperable` como si
  fueran la misma escala de "qué tan cerca está esto de perderse para
  siempre". Esto evita que María tenga que decidir manualmente qué
  bandeja revisar primero — el sistema ya se lo dice.
- **`vencida_perdida` como registro de fallas, no como bandeja de
  trabajo**. Es la única categoría sin checkbox de gestión ni barra de
  urgencia: no hay nada que hacer ahí. Si esa lista crece, es la señal de
  que el sistema está fallando en su propósito, y se ve y se siente así
  a propósito (componente `LostLog` separado de la tabla de trabajo).
- **Backend con CRUD completo** sobre `clientes` y `polizas`, más tres
  endpoints de negocio explícitos (`contactar`, `declinar`, `renovar`) en
  vez de un `PATCH` genérico, porque cada uno representa una decisión de
  negocio distinta, no solo una edición de campo.
- **El estado no se persiste en la base de datos.** Se calcula siempre a
  partir de `fecha_vencimiento`, en una sola función de dominio
  (`domain/policyStatus.js` en el frontend). Es la decisión de diseño más
  importante de todo el proyecto — ver "Trade-offs" más abajo.
- Frontend de una sola pantalla, arquitectura Presentational/Container:
  componentes puros en `components/presentational/`, un único contenedor
  (`Dashboard.jsx`) que conecta datos y presentación, y un hook
  (`usePolicies`) que cruza la API con las reglas de negocio del dominio.
- 6 tests de backend sobre el caso más crítico: que `renovarPoliza`
  reinicie correctamente `contactada` y `declinada` en el mismo `UPDATE`
  que mueve la fecha. 3 tests de frontend sobre los límites exactos de la
  ventana de 30 días (día 30 vs. día 31) y la priorización de urgencia.

### Dejado fuera, con justificación

- **Autenticación.** El alcance es un solo asesor (María); agregar login
  no aporta nada a la demostración del problema real y consume tiempo que
  vale más invertido en la regla de negocio central. Si se necesitara
  multi-asesor, el cambio es agregar un `asesor_id` a `clientes` — no
  rompe el resto del modelo.
- **Control de renovación en la interfaz.** El backend soporta
  completamente `POST /api/polizas/:id/renovar` (mover la fecha de
  vencimiento y reiniciar el ciclo), pero no construí el formulario en el
  frontend para dispararlo desde la UI. Es la pieza más importante que
  falta para que el flujo "contactar → cliente confirma → renovar" sea
  operable de principio a fin solo desde la pantalla. Quedó fuera por
  decisión explícita de tiempo, no por descuido — el endpoint y la lógica
  de negocio (reinicio de `contactada`/`declinada`) ya están probados.
- **Bitácora de contactos con notas.** Consideré modelar cada intento de
  contacto como una fila en una tabla separada (fecha + nota), que hubiera
  resuelto más a fondo la queja original de María de "pierdo el contexto
  de qué le ofrecí a quién". Se simplificó a un booleano `contactada` por
  alcance de tiempo. Documentado como limitación conocida.
- **Paginación.** Con 280 clientes y un puñado de pólizas cada uno, el
  volumen de datos para un solo asesor no lo justifica en este MVP, pero
  sí sería necesario antes de producción real (ver README).
- **Multi-tipo de póliza con reglas propias.** El campo `tipo` existe como
  texto libre, pero toda la lógica de la ventana de 30 días asume pólizas
  de auto. Otros ramos (hogar, vida) probablemente tienen reglas
  regulatorias distintas que no se investigaron para esta prueba.

## Supuestos

- La regla de 30 días aplica específicamente a pólizas de auto en
  Colombia (es lo único que el enunciado especifica con ese nivel de
  detalle); por eso el dato sembrado en la base usa `tipo = 'Auto'` en
  todos los casos.
- Un solo asesor usa el sistema (María). No hay tabla de asesores.
- "Por vencer" se interpretó literalmente como los 5 días mencionados en
  la conversación de diseño con el cliente de este proyecto, no como un
  valor configurable — queda como constante nombrada
  (`WARNING_DAYS_BEFORE_EXPIRATION`) fácil de cambiar si la regla de
  negocio lo requiere.
- El formato de fecha en toda la base de datos y la API es ISO 8601
  (`YYYY-MM-DD`), sin hora, porque la granularidad del negocio es por día,
  no por hora exacta.
- Los datos de ejemplo (13 clientes, 13 pólizas) se generan con fechas
  relativas a "hoy" en tiempo de ejecución, para que la demo siempre
  muestre casos representativos de los 4 estados sin importar cuándo se
  corra el proyecto.

## Cómo funciona el sistema — flujos principales

**Flujo principal: revisar y gestionar la cola de riesgo.**
María abre el dashboard. Ve 4 tarjetas con conteos (vigentes, por vencer,
recuperables, perdidas) y, por defecto, una tabla con todas las pólizas
accionables (`por_vencer` + `vencida_recuperable`) ordenadas por
urgencia real — la que está más cerca de pasar a `vencida_perdida`
aparece primero, sin importar si todavía no venció o si ya venció hace
varios días. Hace clic en una tarjeta para filtrar solo esa categoría;
clic de nuevo (o el enlace de "ver toda la cola") para volver a la vista
completa.

**Flujo de gestión de una póliza.**
Por cada fila, María puede marcar "Contactada" (llamó al cliente en este
ciclo) o "Declinó" (el cliente ya dijo que no va a renovar — la póliza
sale de la cola de urgencia, aunque sigue siendo visible si se filtra por
su categoría real, atenuada visualmente).

**Flujo de renovación (hoy solo vía API, no desde la UI — ver
limitaciones).**
Cuando el cliente confirma que renueva, se llama
`POST /api/polizas/:id/renovar` con la nueva fecha de vencimiento. Esto
mueve `fecha_vencimiento` hacia adelante y reinicia `contactada` y
`declinada` a `false` en la misma operación: empieza un ciclo nuevo, y en
ese ciclo nuevo nadie ha sido contactado todavía.

## Modelo de datos

Dos tablas, relación 1→N (`clientes` → `polizas`):

```
clientes
  id            INTEGER PK
  nombre        TEXT NOT NULL
  telefono      TEXT NOT NULL
  email         TEXT
  created_at    TEXT

polizas
  id                  INTEGER PK
  cliente_id          INTEGER FK → clientes(id) ON DELETE CASCADE
  tipo                TEXT NOT NULL DEFAULT 'Auto'
  aseguradora         TEXT NOT NULL
  fecha_vencimiento   TEXT NOT NULL   -- ISO 8601, YYYY-MM-DD
  contactada          INTEGER (0/1)  -- bool: contacto en el ciclo actual
  declinada           INTEGER (0/1)  -- bool: cliente ya dijo que no
  created_at          TEXT
  updated_at          TEXT           -- mantenido por trigger
```

Deliberadamente **no existe una columna `estado`**. Es la decisión de
diseño que más defendería de toda la prueba: ver "Trade-offs".

Índices sobre `cliente_id` y `fecha_vencimiento` (las dos columnas por
las que se filtra/ordena con más frecuencia). Un trigger mantiene
`updated_at` al día en cada `UPDATE` de `polizas` — es la única lógica que
delego a SQLite, porque es un timestamp técnico, no una regla de negocio.

## Endpoints expuestos

```
GET    /api/health

GET    /api/clientes
GET    /api/clientes/:id
POST   /api/clientes
PATCH  /api/clientes/:id
DELETE /api/clientes/:id

GET    /api/polizas                 -- incluye JOIN con datos del cliente
GET    /api/polizas/:id
GET    /api/polizas/by-cliente/:clienteId
POST   /api/polizas
PATCH  /api/polizas/:id
DELETE /api/polizas/:id

POST   /api/polizas/:id/contactar   { contactada: true|false }
POST   /api/polizas/:id/declinar    { declinada: true|false }
POST   /api/polizas/:id/renovar     { fecha_vencimiento: "YYYY-MM-DD" }
```

Las tres acciones de negocio están separadas del `PATCH` genérico a
propósito: `contactar`/`declinar`/`renovar` son verbos de negocio con
semántica propia (renovar, por ejemplo, dispara el reinicio de dos campos
a la vez), no ediciones arbitrarias de columnas.

## Trade-offs que consideré

**Estado calculado vs. estado persistido — la decisión central.**
Guardar el estado como columna (`vigente`/`por_vencer`/etc.) habría hecho
las consultas de filtrado más simples de escribir en SQL. Lo descarté
porque un estado derivado del tiempo que se guarda como dato estático
necesita un proceso que lo mantenga sincronizado (un cron, un trigger
complejo), y si ese proceso falla o se retrasa, el sistema le miente a
María exactamente sobre el dato que más le importa: si una póliza sigue
siendo recuperable o no. Preferí una sola fuente de verdad (una función
pura sobre `fecha_vencimiento`) aunque eso mueva la responsabilidad del
cálculo al frontend y haga que el backend, por sí solo, no pueda
responder "qué hay vencido" sin que el cliente se lo pida ya
interpretado.

**SQLite con múltiples drivers en cascada vs. uno solo.**
El entorno de desarrollo donde construí esto bloqueaba la compilación
nativa de `better-sqlite3`. En vez de comprometer la elección de
herramienta para producción, implementé un fallback en cascada
(`node:sqlite` → `better-sqlite3` → `node-sqlite3-wasm`) con un pequeño
adaptador que normaliza las diferencias de API entre ellos. El costo es
una capa extra de indirección en `connection.js`; el beneficio es que el
código es portable sin importar el entorno de quien lo evalúe, sin asumir
nada sobre su conectividad de red.

**Cola única de urgencia vs. bandejas separadas por estado.**
Habría sido más simple mostrar 4 listas independientes, una por estado.
Elegí cruzar `por_vencer` y `vencida_recuperable` en una sola cola
ordenada porque es la forma más directa de cumplir el objetivo declarado
del proyecto ("que nunca lleguen a perdida") — le quita a María la carga
cognitiva de decidir cuál de varias bandejas mirar primero.

**Booleano `declinada` vs. modelar un historial completo de decisiones del
cliente.**
Un cliente podría declinar, luego cambiar de opinión, y el sistema no
distingue "nunca lo contacté" de "lo contacté y dijo que sí veremos" de
"declinó pero quizás reconsidere". Un booleano es una simplificación
deliberada por tiempo; una máquina de estados más rica (con motivos de
declinación, fecha de la decisión) sería el siguiente paso natural si
esto avanzara más allá de un MVP.
