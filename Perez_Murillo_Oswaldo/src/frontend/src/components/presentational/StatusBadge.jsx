// components/presentational/StatusBadge.jsx
//
// Puro: traduce un código de estado a una etiqueta visible. Toma el
// diccionario estático STATUS_META (no funciones de cálculo) para que la
// palabra exacta que ve María en pantalla viva en un solo lugar.

import { STATUS_META } from '../../domain/policyStatus';

export function StatusBadge({ status }) {
  const meta = STATUS_META[status];
  return (
    <span className="status-badge" data-tone={meta?.tone}>
      {meta?.label ?? status}
    </span>
  );
}
