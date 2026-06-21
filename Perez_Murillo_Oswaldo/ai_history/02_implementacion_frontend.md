# 02 — Implementación inicial del frontend

---

## Construcción del scaffold

Claude crea la estructura de carpetas y construye, en orden:

1. **`domain/policyStatus.js`** — única fuente de verdad. Define
   `WARNING_DAYS_BEFORE_EXPIRATION = 5` y `RENEWAL_WINDOW_DAYS = 30` como
   constantes nombradas (no números mágicos). La función
   `computePolicyStatus(expirationDate, today)` calcula los 4 estados y,
   lo más importante, un `urgencyRank` continuo: para pólizas por vencer,
   `urgencyRank = 30 + daysUntilExpiration`; para vencidas recuperables,
   `urgencyRank = daysRemainingInWindow`. Esto hace que el día exacto de
   vencimiento sea el punto de empalme entre ambas escalas (rank=30 en
   ambos lados), permitiendo ordenar todo en una sola cola sin importar si
   la póliza ya venció o no.

2. **`data/mockPolicies.js`** — 13 pólizas con fechas relativas a "hoy"
   (vía `isoDateOffset`), cubriendo los 4 estados, incluyendo casos límite
   deliberados (pólizas a 1-2 días de pasar a `vencida_perdida`).

3. **`api/policiesApi.js`** — capa de acceso a datos con la misma firma
   que tendría una llamada real al backend (`getPolicies()`,
   `setPolicyManaged()`), para que el swap futuro no requiera tocar nada
   más arriba en la cadena.

4. **`hooks/usePolicies.js`** — cruza datos (`api/`) con reglas de negocio
   (`domain/`). Expone `actionableQueue` (ordenada por `urgencyRank`),
   `vigentes`, `perdidas`, `summary` (conteos), y `toggleManaged` con
   actualización optimista.

5. **`styles/tokens.css`** — sistema de diseño con tema oscuro inicial
   ("torre de control"), tipografías de sistema (sin dependencias
   externas, para que corra con o sin internet).

6. **Componentes presentacionales puros**, cada uno con una sola
   responsabilidad: `UrgencyGauge` (barra de progreso de la línea de
   tiempo completa), `StatusBadge`, `SummaryCard`, `PolicyRow` (el único
   componente que mezcla un condicional de negocio — qué gauge mostrar
   según el estado — pero sin calcular fechas), `PolicyTable`, y
   `LostLog` — deliberadamente **separado** de `PolicyTable` en vez de
   reutilizarla con props distintas, porque una póliza perdida no tiene
   checkbox de gestión ni gauge: no hay nada que hacer con ella, y darle
   la misma forma visual que la cola de trabajo activa la haría parecer
   "una bandeja más".

7. **`components/Dashboard.jsx`** — el contenedor: conecta `usePolicies`
   con los componentes puros, maneja el estado de tab activo (en esta
   primera versión, con tabs separados de las tarjetas — esto se corregirá
   en la siguiente ronda de feedback).

Verificación: `npm install`, `npm run build` (compila limpio), 3 tests en
`tests/policyStatus.test.js` sobre los casos más críticos:

- el día 30 exacto post-vencimiento sigue siendo `vencida_recuperable`
  (no `vencida_perdida`)
- el día 31 ya es `vencida_perdida`
- el ranking de urgencia prioriza correctamente una recuperable crítica
  (5 días para perderse) sobre una por-vencer lejana (4 días para vencer)

Los 3 tests pasan. Claude entrega un resumen de la estructura y pregunta
si seguir afinando el frontend o saltar al backend, señalando
honestamente que no puede ver una captura real del resultado visual en
este entorno (sin navegador disponible para verificación visual directa).

---

## Turno — Entrega del primer zip

**Usuario:** "Dame el front y lo corro en local para probarlo"

**Claude:** empaqueta `src/frontend/` (excluyendo `node_modules/` y
`dist/`) en un zip y lo entrega vía `present_files`, con instrucciones de
`npm install && npm run dev`.
