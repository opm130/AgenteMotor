# 07 — Code review del snippet Flask

---

## Turno — Pedido de análisis

Tras conectar frontend y backend, Claude propone continuar con
`code_review.md` como siguiente tarea autocontenida de la lista de
pendientes (no requería más decisiones del usuario para arrancar).

**Tarea:** analizar el snippet `expired_policies.py` provisto en el
enunciado (un endpoint Flask generado por IA que lista pólizas vencidas de
un asesor), asumiendo que va a producción.

**Enfoque de Claude:** siguiendo la instrucción explícita del enunciado
("buscamos profundidad sobre cantidad. Dos problemas bien analizados valen
más que diez cosméticos"), se eligen 3 problemas para analizar en
profundidad, cada uno con: línea/función exacta, qué está mal, por qué
importa en producción, qué comportamiento de negocio se rompe (en
términos de impacto sobre María/el asesor/el cliente), y cómo se
arreglaría con código concreto:

1. **La consulta rompe la regla de negocio central**: el `WHERE` no tiene
   límite superior de los 30 días, y el umbral de prioridad
   (`days_overdue > 7`) es un número arbitrario sin relación con la
   ventana regulatoria real — mezcla pólizas recuperables con pólizas ya
   perdidas bajo la misma etiqueta `"urgent"` y la misma recomendación
   ("contactar urgentemente para evitar la pérdida"), cuando para las ya
   perdidas esa recomendación es directamente falsa.

2. **Problema N+1**: dos queries adicionales (cliente, conteo de
   intentos) dentro del loop por cada póliza — a escala de 500 asesores
   con carteras de cientos de clientes, esto se vuelve un cuello de
   botella real, justo en el momento de mayor uso (lunes en la mañana,
   según el propio testimonio de María en el enunciado).

3. **`debug=True` + sin manejo de conexión/excepciones**: el debugger de
   Werkzeug expuesto es ejecución remota de código si cualquier excepción
   no controlada ocurre; la conexión SQLite que nunca se cierra agota
   descriptores de archivo bajo tráfico sostenido.

Se deja fuera, a propósito y de forma explícita, hallazgos menores
(validación de `advisor_id` inexistente, columna `status` seleccionada
pero nunca usada) por tener impacto marginal comparado con los tres
anteriores.

El documento se entrega como `code_review.md` independiente.

**Usuario:** confirma que no ve ni el back ni el front en la interfaz
(problema de visualización de los zips ya entregados, no de contenido).
Claude vuelve a presentar los tres archivos (`agentemotor-backend.zip`,
`agentemotor-frontend.zip`, `code_review.md`) con `present_files`,
confirmando que seguían existiendo en el entorno de trabajo.
