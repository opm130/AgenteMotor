# 01 — Planeación

Herramienta: Claude (claude.ai, chat). Todo el desarrollo de este proyecto
se hizo en conversación directa con Claude, incluyendo lectura del PDF de
la prueba, diseño y todo el código.

---

## Turno 1 — Carga del enunciado

**Usuario:** sube el PDF `PRUEBA_TECNICA_AGENTEMOTOR_2026_v052026.pdf` y
pide: "Lee y contextualizate de este documento"

**Claude:** lee el PDF completo y resume su entendimiento del contexto:
quién es Agentemotor, el problema de María (Excel que se rompe, pierde
contexto, pierde 5-10 clientes/mes), la regla regulatoria de los 30 días
post-vencimiento, los entregables requeridos (backend REST, frontend de
una pantalla, persistencia, 2-3 tests del caso crítico, documentación), las
restricciones de setup (máx. 3 comandos, sin Docker, sin servicios cloud),
y la segunda parte de la prueba (code review de un snippet Flask).
Identifica de entrada candidatos a problemas en el snippet (N+1, sin
paginación, `debug=True`, umbral de prioridad que ignora la ventana de 30
días) para profundizar más adelante. Señala que el historial de esta
misma conversación es parte obligatoria de la entrega.

---

## Turno 2 — Propuesta inicial de dashboard

**Usuario:**
> "Vamos a comenzar a atacar el proyecto desde el front. Como se solicita
> una sola pantalla que te parece si creamos un dashboard que permita a
> Maria gestionar las polizas, que marque las proximas a vencer (5 dias
> antes) de un color diferenciador, podriamos poner unas tarjetas que
> indiquen el numero de polizas a vencer. Como solo es una pagina osea un
> SPA podriamos utilizar react para este trabajo.
> Para este proyecto de react utilicemos una arquitectura Presentational &
> Conditional y un patron de diseño DRY para que sea mas escalable,
> distribuido y facil de encontrar errores y bugs"

**Claude — punto de inflexión importante:** en vez de aceptar la propuesta
tal cual, señala un vacío: marcar solo "próximas a vencer" (5 días antes
del vencimiento) deja invisible la otra mitad del problema — la ventana de
30 días *después* del vencimiento, que es la regla de negocio central de
todo el proyecto. Propone pasar de 2 estados implícitos a 4 estados
explícitos:

- `vigente`
- `por_vencer` (5 días antes)
- `vencida_recuperable` (dentro de los 30 días post-vencimiento)
- `vencida_perdida` (fuera de la ventana)

Esto da las tarjetas de conteo "gratis" (cada una es solo un `count()` por
estado). Propone una estructura de carpetas con `domain/` como única fuente
de verdad para el cálculo de estado, separado de `components/presentational/`
(puros) y un contenedor (`Dashboard.jsx`).

Pregunta si "Presentational & Conditional" se refiere al patrón
Container/Presentational clásico o algo distinto — el usuario no corrige,
así que se asume la lectura clásica.

Usa `ask_user_input_v0` para decidir: (a) mock data vs. backend mínimo en
paralelo, (b) JavaScript vs. TypeScript.

**Usuario responde a las preguntas:**
> "Me parece correcto pero la idea de esta automatizacion es que las
> polizas NUNCA lleguen a vencidad perdida.
> Por el momento no existe el back por lo cual vamos a y probando desde
> este punto; la contextualizacion que tienes de P&C es cierta y el DRY me
> permitira la reutilizacion del codigo."

**Claude — segundo punto de inflexión:** la frase "que nunca lleguen a
vencida perdida" cambia el diseño de raíz. Dos consecuencias concretas:

1. La cola de trabajo principal debe ordenarse por una métrica de urgencia
   **continua** que cruce `por_vencer` y `vencida_recuperable` como una
   sola escala (esto se convertirá en `urgencyRank` en el dominio) — no
   como dos bandejas separadas que el asesor tiene que revisar por
   separado.
2. `vencida_perdida` deja de ser una fila "accionable" en la tabla (ya no
   hay nada que gestionar) y se convierte en un registro de fallas del
   sistema — algo que se cuenta, no algo que se trabaja. Si esa lista
   crece, es la señal de que el sistema no está cumpliendo su propósito.

Confirma JavaScript plano (no TypeScript) por el tiempo estimado de la
prueba, y pasa a construir.
