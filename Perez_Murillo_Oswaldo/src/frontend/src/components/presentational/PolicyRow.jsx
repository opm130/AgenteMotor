// components/presentational/PolicyRow.jsx
//
// Puro + condicional: decide qué rama de UI mostrar (gauge de "por vencer"
// vs. gauge de "vencida recuperable" vs. nada) pero nunca calcula fechas;
// todos los números ya llegan calculados desde el hook. Es la única función
// de la app que mezcla presentación con un condicional de negocio, y existe
// a propósito en un solo lugar para que no se repita en ningún otro
// componente (DRY).
//
// contactada / declinada reflejan exactamente las columnas del backend
// (polizas.contactada, polizas.declinada) — sin traducción de nombres
// entre capas.

import { StatusBadge } from './StatusBadge';
import { UrgencyGauge } from './UrgencyGauge';
import { POLICY_STATUS } from '../../domain/policyStatus';

function gaugeFor(policy) {
  if (policy.status === POLICY_STATUS.POR_VENCER) {
    return {
      tone: 'por_vencer',
      label: `Vence en ${policy.daysUntilExpiration} día${policy.daysUntilExpiration === 1 ? '' : 's'}`,
    };
  }
  if (policy.status === POLICY_STATUS.VENCIDA_RECUPERABLE) {
    return {
      tone: 'recuperable',
      label: `${policy.daysRemainingInWindow} día${policy.daysRemainingInWindow === 1 ? '' : 's'} para perder la ventana`,
    };
  }
  return null;
}

export function PolicyRow({ policy, onToggleContactada, onToggleDeclinada }) {
  const gauge = gaugeFor(policy);

  return (
    <tr className="policy-row" data-tone={gauge?.tone} data-declinada={!!policy.declinada}>
      <td>
        <div className="policy-row__client">{policy.client_name}</div>
        <div className="policy-row__phone">{policy.client_phone}</div>
      </td>
      <td>{policy.policy_type} · {policy.insurer}</td>
      <td><StatusBadge status={policy.status} /></td>
      <td className="policy-row__gauge-cell">
        {gauge && <UrgencyGauge progress={policy.progress} label={gauge.label} tone={gauge.tone} />}
      </td>
      <td>
        <label className="policy-row__checkbox">
          <input
            type="checkbox"
            checked={!!policy.contactada}
            onChange={(e) => onToggleContactada(policy.id, e.target.checked)}
          />
          Contactada
        </label>
      </td>
      <td>
        <label className="policy-row__checkbox policy-row__checkbox--declinar">
          <input
            type="checkbox"
            checked={!!policy.declinada}
            onChange={(e) => onToggleDeclinada(policy.id, e.target.checked)}
          />
          Declinó
        </label>
      </td>
    </tr>
  );
}
