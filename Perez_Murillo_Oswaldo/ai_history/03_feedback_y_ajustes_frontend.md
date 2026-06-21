# 03 — Feedback tras prueba en local y ajustes

---

## Turno — Primera ronda de feedback

**Usuario:**
> "Ya cree el proyecto probe y las sugerencias son :
> 1-Las cards deberian de hacer el filtro que se hace debja de las mismas
> 2-Los colores estan muy oscuros utiliza colores mas vivos
> 3-Entiendo que estas poniendo datos incrustados por lo cual debes de
> crear varios componentes extra (por el momento esta bien pero hay que
> quitarlos cuando se cree el back)"

**Claude — interpretación de cada punto:**

1. Las tarjetas de resumen pasan a ser el filtro: se eliminan los tabs
   separados (decisión duplicada con las tarjetas) y `SummaryCard` se
   convierte en un `<button>` clicable con estado `active`. El contenedor
   (`Dashboard.jsx`) maneja qué tono está activo y filtra la tabla de
   abajo en consecuencia.

2. "Muy oscuro" se interpreta como aplicable tanto al fondo como a la
   paleta completa — no solo bajar el brillo, sino cambiar a un tema claro
   (fondo blanco/gris muy claro, texto oscuro) con los 4 colores de estado
   bien saturados (verde `#16a34a`, ámbar `#f59e0b`, rojo `#dc2626`, gris
   `#6b7280`).

3. Aísla **todo** el código mock en una carpeta `src/mocks/` dedicada
   (`mockPolicies.js` + `mockPolicyRepository.js`), con comentarios
   explícitos de advertencia ("SOLO PARA DESARROLLO SIN BACKEND").
   `api/policiesApi.js` queda como el único punto de swap: importa de
   `mocks/`, y deja comentado el código real de `fetch()` que lo
   reemplazará, para que el día del swap sea mecánico (borrar import,
   descomentar fetch, borrar carpeta `mocks/` completa).

Se verifica que el build sigue compilando y los 3 tests siguen pasando
tras la reestructuración. Se re-empaqueta y entrega el zip actualizado.

**Usuario:** "Listo" (sin más comentarios — se interpreta como aprobado).
