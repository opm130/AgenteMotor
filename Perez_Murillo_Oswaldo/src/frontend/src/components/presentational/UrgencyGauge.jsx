// components/presentational/UrgencyGauge.jsx
//
// Elemento "firma" del dashboard: una barra que recorre la línea de tiempo
// completa (aviso de 5 días -> vencimiento -> límite de la ventana de 30
// días). No es un detalle decorativo: es la única razón por la que este
// dashboard reemplaza el Excel de María — convierte "vencida hace 22 días"
// en algo que se lee de un vistazo, no que se calcula mentalmente.
//
// Puro: recibe { progress, label, tone } y solo pinta. Cero lógica de fechas.

export function UrgencyGauge({ progress, label, tone }) {
  const pct = Math.max(0, Math.min(1, progress ?? 0)) * 100;

  return (
    <div className="urgency-gauge" data-tone={tone}>
      <div className="urgency-gauge__track">
        <div className="urgency-gauge__fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="urgency-gauge__label">{label}</span>
    </div>
  );
}
