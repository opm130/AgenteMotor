# Code Review — `expired_policies.py`

Contexto del análisis: este endpoint fue generado por una IA respondiendo al
prompt "hazme un endpoint Python/Flask que liste las pólizas vencidas de un
asesor para que las pueda gestionar", y se asume que va a producción.

No hago un listado exhaustivo de hallazgos cosméticos. Me enfoco en tres
problemas que tienen impacto real sobre el negocio de María y sobre la
estabilidad del sistema en producción.

---

## 1. La consulta rompe la regla de negocio central del producto: no hay límite superior de la ventana de 30 días

**Dónde:** función `list_expired_policies`, la consulta SQL:

```python
cursor.execute(
    "SELECT id, client_id, insurer, expiration_date, status "
    "FROM policies WHERE advisor_id = ? AND expiration_date < ?",
    (advisor_id, today)
)
```

y más abajo:

```python
priority = 'urgent' if days_overdue > 7 else 'normal'
```

**Qué está mal:** el `WHERE` filtra "todo lo que venció antes de hoy", sin
ningún límite superior. Esto trae de vuelta pólizas vencidas hace 2 días
junto con pólizas vencidas hace 200 días, mezcladas en la misma lista, con
el mismo `recommended_action`: *"Contactar urgentemente para evitar pérdida
del cliente"*.

El umbral de prioridad (`days_overdue > 7`) tampoco tiene ninguna relación
con la regla de negocio real, que es la ventana de 30 días post-vencimiento
mencionada explícitamente en el enunciado. Es un número arbitrario que no
viene de ningún requisito — probablemente un placeholder que la IA generó
porque "7 días" suena razonable para algo "urgente", sin que el prompt
original le diera el dato del límite regulatorio real.

**Por qué importa (impacto real en producción):** este endpoint es,
literalmente, el corazón del producto que estamos construyendo. La razón de
ser de todo el sistema es que *vencida hace 5 días* y *vencida hace 35 días*
son estados de negocio completamente distintos: el primero es recuperable
sin perder al cliente, el segundo ya es competencia abierta con cualquier
otro intermediario. Esta consulta los presenta como si fueran lo mismo.

**Qué comportamiento de negocio se rompe:** dos cosas, en direcciones
opuestas:

- A una póliza vencida hace 35 días (ya perdida, sin nada que hacer) se le
  asigna `priority: "urgent"` y se le dice a María que la contacte
  "urgentemente para evitar la pérdida del cliente" — cuando el cliente
  *ya se perdió*. Esto le hace perder tiempo a María en un caso sin
  remedio, y peor, le da una falsa sensación de que todavía hay margen de
  acción cuando no la hay.
- Una póliza vencida hace 28 días (con apenas 2 días reales para actuar
  antes de perderse para siempre) recibe la misma etiqueta `"urgent"` que
  una vencida hace 8 días (con 22 días de margen todavía). María no tiene
  forma de distinguir, mirando esta respuesta, cuál de las dos necesita
  una llamada *hoy mismo* y cuál puede esperar un día más. Es exactamente
  el escenario que el enunciado describe como el problema actual de María
  con su Excel: pierde 5-10 clientes al mes porque no se da cuenta a
  tiempo de cuáles están a punto de vencer la ventana. Este endpoint no
  resuelve ese problema, lo reproduce con otra interfaz.

**Cómo lo arreglaría:** acotar la consulta a la ventana de 30 días, y
calcular una urgencia basada en cuántos días *quedan* dentro de esa
ventana, no en cuántos días han pasado desde un punto fijo arbitrario:

```python
RENEWAL_WINDOW_DAYS = 30

cursor.execute(
    "SELECT id, client_id, insurer, expiration_date, status "
    "FROM policies "
    "WHERE advisor_id = ? "
    "AND expiration_date < ? "
    "AND julianday(?) - julianday(expiration_date) <= ?",
    (advisor_id, today, today, RENEWAL_WINDOW_DAYS)
)
# ...
days_remaining_in_window = RENEWAL_WINDOW_DAYS - days_overdue
priority = 'urgent' if days_remaining_in_window <= 5 else 'normal'
```

Con esto, las pólizas que ya pasaron la ventana simplemente no aparecen en
"pólizas por gestionar" (son un caso aparte: registro de pérdidas, no cola
de trabajo), y la urgencia refleja cuánto tiempo *real* le queda al asesor
para actuar, no cuánto tiempo ha pasado desde un punto sin relación con la
regla de negocio.

---

## 2. Problema N+1: dos queries adicionales por cada póliza, dentro del loop

**Dónde:** dentro del `for policy in expired:`, líneas:

```python
cursor.execute("SELECT name, phone FROM clients WHERE id = ?", (client_id,))
client = cursor.fetchone()
cursor.execute("SELECT COUNT(*) FROM contact_attempts WHERE policy_id = ?", (policy_id,))
attempts = cursor.fetchone()[0]
```

**Qué está mal:** por cada póliza vencida que devuelve la primera consulta,
el código ejecuta dos consultas adicionales, secuenciales, contra la base
de datos. Si un asesor tiene 30 pólizas vencidas en su cartera (no es un
número alto para 280 clientes), este endpoint termina ejecutando 1 + 30×2 =
61 queries en una sola petición HTTP.

**Por qué importa (impacto real en producción):** Agentemotor tiene más de
500 intermediarios activos y procesa 1.8 millones de cotizaciones al mes.
Si cada uno de esos asesores carga este endpoint al iniciar su día (que es
exactamente el flujo que describe el enunciado — "cada lunes filtro las
pólizas que vencen"), y cada carga dispara docenas de queries secuenciales,
el tiempo de respuesta crece linealmente con el tamaño de la cartera del
asesor y el sistema entero se vuelve sensible a picos de uso simultáneo
(lunes a primera hora, presumiblemente el momento de mayor tráfico para
este endpoint específico). Con SQLite en particular —que serializa
escrituras y puede bloquearse bajo carga concurrente— esto es aún más
frágil que con un motor cliente-servidor.

**Qué comportamiento de negocio se rompe:** la experiencia de María se
vuelve lenta o directamente falla en el momento exacto en que más necesita
el sistema: el lunes en la mañana, revisando su cola de pólizas por vencer.
Una herramienta que reemplaza un Excel tiene que ser, como mínimo, más
rápida que abrir el Excel — si el dashboard tarda varios segundos (o falla)
en cargar, María pierde confianza en la herramienta y vuelve a su hoja de
cálculo.

**Cómo lo arreglaría:** una sola consulta con `JOIN` a `clients`, y una
subconsulta o `JOIN` agregado para el conteo de intentos de contacto, en
lugar de round-trips por fila:

```python
cursor.execute(
    """
    SELECT p.id, p.client_id, p.insurer, p.expiration_date,
           c.name, c.phone,
           COALESCE(ca.attempts, 0) AS contact_attempts
    FROM policies p
    JOIN clients c ON c.id = p.client_id
    LEFT JOIN (
        SELECT policy_id, COUNT(*) AS attempts
        FROM contact_attempts
        GROUP BY policy_id
    ) ca ON ca.policy_id = p.id
    WHERE p.advisor_id = ?
      AND p.expiration_date < ?
      AND julianday(?) - julianday(p.expiration_date) <= ?
    """,
    (advisor_id, today, today, RENEWAL_WINDOW_DAYS)
)
```

Esto reduce el endpoint a una sola consulta sin importar cuántas pólizas
tenga el asesor en su cartera.

---

## 3. `debug=True` en lo que se asume que va a producción, sin manejo de errores ni cierre de conexión

**Dónde:** la última línea del archivo:

```python
if __name__ == '__main__':
    app.run(debug=True)
```

y, en general, la ausencia de cualquier `try/except` o cierre explícito de
`conn` en toda la función.

**Qué está mal:** son dos problemas relacionados, ambos de robustez:

- `debug=True` deja activo el debugger interactivo de Werkzeug. Si
  cualquier excepción no controlada ocurre en una petición (por ejemplo,
  un `advisor_id` que rompe el `strptime` por una fecha mal formada en la
  base de datos), Flask muestra una página de error que incluye una
  consola interactiva de Python embebida en el navegador, accesible para
  cualquiera que vea ese error. Es ejecución remota de código, no una
  molestia menor.
- La conexión `conn = sqlite3.connect(DB)` nunca se cierra (no hay
  `conn.close()`, ni un `with sqlite3.connect(DB) as conn:`, ni un
  `finally`). Bajo tráfico sostenido, esto agota el límite de conexiones o
  descriptores de archivo abiertos del proceso, y el síntoma típico que
  vería el equipo de soporte es `database is locked` o `too many open
  files` — errores intermitentes y difíciles de reproducir, justo cuando
  más usuarios están usando el sistema.

**Por qué importa (impacto real en producción):** el riesgo de seguridad
de `debug=True` es severo y no depende del volumen de tráfico — basta con
que un usuario (o un atacante) dispare cualquier excepción para exponer la
consola. El problema de conexiones sin cerrar sí depende del volumen, pero
con 500 intermediarios y 1.8M cotizaciones/mes el umbral para empezar a ver
fallos se alcanza rápido.

**Qué comportamiento de negocio se rompe:** en el peor caso (la consola de
debug expuesta), no es solo un bug de UX: es una vía de acceso a la base de
datos completa de Agentemotor —pólizas, datos de contacto de clientes de
las 14 aseguradoras— desde un endpoint público. En el caso más probable
(conexiones agotadas), María empieza a ver errores intermitentes
"aleatorios" en su dashboard sin relación aparente con lo que está
haciendo, lo cual es el tipo de comportamiento que más rápido destruye la
confianza en una herramienta nueva.

**Cómo lo arreglaría:**

```python
import os

app.run(debug=os.environ.get('FLASK_ENV') == 'development')
```

o, mejor, no usar `app.run()` en absoluto en producción (servir con
gunicorn/uwsgi detrás de un proceso manager), y envolver el acceso a datos
en un context manager para garantizar el cierre de la conexión incluso si
algo falla a mitad de camino:

```python
def list_expired_policies(advisor_id):
    try:
        with sqlite3.connect(DB) as conn:
            cursor = conn.cursor()
            # ... lógica de la consulta ...
            return jsonify(result), 200
    except sqlite3.Error as e:
        app.logger.error(f"Error de base de datos: {e}")
        return jsonify({'error': 'Error interno'}), 500
```

---

## Nota sobre el alcance de este review

No incluyo aquí hallazgos menores como la falta de validación de que
`advisor_id` exista antes de consultar (hoy simplemente devuelve una lista
vacía si el asesor no existe, en vez de un 404), o el hecho de que la
columna `status` se selecciona de la base de datos pero nunca se usa en la
respuesta. Son reales, pero comparados con los tres puntos de arriba, su
impacto en el negocio de María es marginal — y el enunciado pide
profundidad sobre cantidad.
