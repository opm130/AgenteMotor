// components/presentational/SummaryCard.jsx
//
// Puro. Una sola tarjeta reutilizada 4 veces (vigentes, por vencer,
// recuperables, perdidas) — esto es DRY en práctica: no hay 4 componentes
// casi-iguales, hay 1 con props distintas. Ahora también funciona como
// control de filtro: el contenedor decide qué pasa al hacer click,
// este componente solo refleja si está activa o no.

export function SummaryCard({ label, count, tone, hint, active, onClick }) {
  return (
    <button
      type="button"
      className="summary-card"
      data-tone={tone}
      data-active={active}
      onClick={onClick}
      aria-pressed={active}
    >
      <span className="summary-card__count">{count}</span>
      <span className="summary-card__label">{label}</span>
      {hint && <span className="summary-card__hint">{hint}</span>}
    </button>
  );
}
