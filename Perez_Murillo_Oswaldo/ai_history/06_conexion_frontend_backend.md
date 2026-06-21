# 06 — Conexión frontend ↔ backend

---

## Turno — Pedido de conexión

**Usuario:** "Si ajusta el front para el back" seguido de "No veo el
back?" (refiriéndose a que los zips entregados anteriormente no se veían
en la interfaz).

**Claude:** antes de reempaquetar, identifica que el vocabulario del mock
original del frontend (`managed`, `contact_attempts`) no coincide con el
modelo de datos real que se diseñó para el backend (`contactada`,
`declinada`, sin contador de intentos). Decide alinear el frontend al
modelo real en vez de forzar el backend a imitar el mock:

- `PolicyRow.jsx`: se reemplaza el checkbox único "Gestionada" por dos
  checkboxes — "Contactada" y "Declinó" — alineados 1:1 con las columnas
  reales de la tabla `polizas`. Se elimina la columna "Intentos de
  contacto" porque el backend no la modela (solo guarda un booleano, no
  un contador) — se prefiere no fingir un dato que no existe.
- `usePolicies.js`: `toggleManaged` se separa en `toggleContactada` y
  `toggleDeclinada`. Las pólizas declinadas se excluyen de
  `actionableQueue` y de los conteos de `summary`, pero siguen siendo
  visibles (atenuadas con opacidad) en sus pestañas correspondientes en
  vez de desaparecer del todo.
- `api/policiesApi.js`: se reemplaza el cuerpo mock por `fetch()` reales
  contra `/api/polizas/...`, usando los 3 endpoints de acción del backend
  (`/contactar`, `/declinar`, `/renovar`).
- `vite.config.js`: se agrega un proxy de `/api` hacia
  `http://localhost:3000`, para que el frontend en desarrollo no necesite
  hardcodear el host del backend ni lidiar con CORS manualmente.
- Se elimina la carpeta `src/mocks/` por completo, cumpliendo el punto 3
  del feedback de la ronda anterior ("quitarlos cuando se cree el back").

Se verifica el flujo completo: el build de producción compila limpio, y
una prueba end-to-end (backend real respondiendo + verificación de que
los nombres de campo del JOIN del backend —`client_name`,
`expiration_date`, etc.— coinciden exactamente con lo que el hook del
frontend espera, sin necesidad de una capa de traducción intermedia).

Se limpian artefactos de desarrollo (`agentemotor.db`, locks de test) y
se re-empaquetan ambos zips.

**Claude señala honestamente una limitación:** el backend ya soporta
renovar una póliza (mover `fecha_vencimiento` hacia adelante vía
`POST /api/polizas/:id/renovar`), pero no se construyó ningún control en
la interfaz para disparar esa acción — el ciclo completo
"contactar → cliente confirma → renovar" no es operable de punta a punta
solo desde la UI todavía. Pregunta explícitamente si cerrar ese hueco
antes de seguir.

**Usuario:** "No, lo dejamos fuera de alcance y lo documentamos como
limitación conocida"

Queda registrado como decisión explícita de alcance para `README.md` y
`spec.md`, no como un olvido.
