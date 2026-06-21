// components/presentational/PolicyTable.jsx
//
// Puro. Una sola tabla reutilizada para cualquier lista de pólizas con la
// misma forma (cola accionable, vigentes). DRY: el header, el estado vacío
// y el mapeo a filas viven en un solo lugar.

import { PolicyRow } from './PolicyRow';

export function PolicyTable({ policies, onToggleContactada, onToggleDeclinada, emptyMessage }) {
  if (policies.length === 0) {
    return <p className="policy-table__empty">{emptyMessage}</p>;
  }

  return (
    <table className="policy-table">
      <thead>
        <tr>
          <th>Cliente</th>
          <th>Póliza</th>
          <th>Estado</th>
          <th>Urgencia</th>
          <th>Contacto</th>
          <th>Declinó</th>
        </tr>
      </thead>
      <tbody>
        {policies.map((policy) => (
          <PolicyRow
            key={policy.id}
            policy={policy}
            onToggleContactada={onToggleContactada}
            onToggleDeclinada={onToggleDeclinada}
          />
        ))}
      </tbody>
    </table>
  );
}
