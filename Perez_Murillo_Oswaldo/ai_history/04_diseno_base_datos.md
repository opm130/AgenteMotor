# 04 — Diseño de la base de datos

---

## Turno 1 — Propuesta inicial del usuario

**Usuario:**
> "Comencemos entonces con la bbdd, vamos a utilizar sqlite creemos una
> base relacional creo que de dos tablas una de usuarios y la otra de
> polizas. El estado en las polizas podria ser un set con
> (Vigentes,Por Vencer,Vencidas)"

**Claude — tres objeciones razonadas, no aceptación automática:**

1. **El set de 3 estados pierde la distinción central del proyecto.** Con
   solo `Vigente/Por Vencer/Vencida` se pierde exactamente la diferencia
   entre "vencida hace 3 días" (recuperable) y "vencida hace 35 días"
   (perdida) — el objetivo acordado en la planeación ("que nunca lleguen a
   perdida") no se puede medir si el dato no distingue esos dos casos.

2. **Propone no guardar el estado como columna fija.** Un estado calculado
   a partir de `fecha_vencimiento` + "hoy" cambia solo con el paso del
   tiempo; si se guarda como columna estática, se desincroniza el día que
   nadie corre un job para refrescarlo. Mejor: la tabla guarda solo la
   fecha, el estado se calcula en cada consulta — la misma filosofía que
   ya rige `domain/policyStatus.js` en el frontend, ahora aplicada
   también al backend.

3. **Objeción sobre "dos tablas" con cliente embebido en pólizas:** si el
   cliente vive embebido en cada fila de póliza, sus datos (teléfono,
   nombre) se duplican una vez por cada póliza que tenga, con riesgo de
   desincronización si cambian. Propone una tabla `clientes` separada con
   relación 1→N hacia `polizas`.

Identifica también que un simple booleano `gestionada` no resuelve la
queja explícita de María ("se pierde el contexto de qué le ofrecí a
quién") y sugiere considerar una bitácora de contactos.

Usa `ask_user_input_v0` con tres preguntas: tabla de clientes separada vs.
embebida, cómo guardar el estado, cómo registrar la gestión.

**Usuario responde:**
> "Tabla 'clientes' separada (normalizado, 3 tablas en total)" /
> "Solo fecha_vencimiento; el estado (4 valores) se calcula en cada
> consulta" / "Columna simple: gestionada (bool) + contador de intentos"

---

## Turno 2 — Corrección del usuario sobre el alcance de "usuarios"

**Usuario:**
> "Lo que te plantee fue una tabla de cliente y otra de polizas estas se
> relaciona de uno a varios y podemos mirar si los estados de las polizas
> guardamos los estados (pero pensando es mas facil y de menos carga que
> el filtro se haga en el front no con consultas directas en la bbdd creo
> yo), miremos si se admite un set."

**Claude:** reconoce la corrección — el usuario nunca pidió una tabla de
"usuarios" genérica, sino `clientes`/`polizas`. Confirma que encaja con
el MVP de un solo asesor (sin autenticación, decisión ya tomada).

Explica que SQLite no tiene tipo `SET`/`ENUM` nativo (es de tipado
dinámico); lo más cercano sería `TEXT` + `CHECK`. Pero, dado que el
usuario acaba de confirmar que el filtro se hace en el front, Claude
señala que **no hace falta ningún campo de estado en absoluto**: si el
front sigue siendo dueño de la regla, la tabla `polizas` no necesita
columna `estado` — solo `fecha_vencimiento`. Pregunta explícitamente si
el usuario está de acuerdo o tenía otra razón (ej. reportes SQL directos)
para quererlo igual.

Propone el esquema mínimo (`clientes`, `polizas` sin columna estado) y
repregunta sobre el campo de gestión pendiente.

---

## Turno 3 — Refinamiento de "gestión" en dos campos distintos

**Usuario:**
> "Para tu duda creariamos un bool de contacto, pero claro esta que si se
> contacto la poliza cambiaria a actualizada o no, ya que el cliente
> decide si sigue con la poliza o no"

**Claude — separa dos conceptos que el usuario estaba mezclando en un solo
campo:** contactar (acción del asesor, en proceso) no es lo mismo que
renovar (resultado, decidido por el cliente). Propone:

- `contactada` (bool): el asesor ya intentó el contacto en este ciclo. Se
  reinicia a `false` automáticamente cuando la póliza se renueva (cambia
  `fecha_vencimiento`), porque empieza un ciclo nuevo.
- Renovar = `UPDATE` que mueve `fecha_vencimiento` hacia adelante. No hay
  estado que actualizar a mano.

Señala un caso suelto: si el cliente dice explícitamente que no continúa,
con solo `contactada` la póliza sigue apareciendo en la cola de urgencia
como si aún hubiera algo que hacer. Pregunta si modelar ese caso.

**Usuario:** "Agregar un campo simple 'declinada' (bool) para sacarla de
la cola de urgencia cuando el cliente ya dijo que no"

Con las cuatro decisiones cerradas, Claude resume el esquema final:
`clientes`/`polizas` (1→N), sin columna `estado`, `contactada` +
`declinada` como booleanos. Documenta como supuesto explícito que la
regla de 30 días es específica de pólizas de auto en Colombia, dejando
`tipo` como texto libre por si se extiende a otros ramos en el futuro.

Empieza a crear el schema, descubre que `sqlite3` CLI no está disponible
en el entorno (pero sí el módulo de Python), y continúa con
`db/schema.sql` + `db/init_db.py` (versión Python, luego descartada al
cambiar de stack — ver bloque 05).
