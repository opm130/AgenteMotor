// tests/policyStatus.test.js
//
// El caso más crítico de todo el proyecto no está en la UI: está en el
// cálculo de fronteras de fecha. Un error de "off-by-one" aquí (usar <=
// en lugar de < en el límite de 30 días) significa que una póliza
// recuperable se marca como perdida un día antes de tiempo, o que una
// póliza ya perdida se sigue mostrando como gestionable. Cualquiera de
// los dos rompe la promesa central del producto.

import { describe, it, expect } from 'vitest';
import { computePolicyStatus, POLICY_STATUS } from '../src/domain/policyStatus';

describe('computePolicyStatus — frontera de la ventana de 30 días', () => {
  it('el día 30 exacto post-vencimiento sigue siendo recuperable, no perdida', () => {
    const today = new Date(2026, 5, 30); // 30 jun 2026
    const expiration = new Date(2026, 4, 31); // 31 may 2026 -> exactamente 30 días antes
    const result = computePolicyStatus(expiration, today);

    expect(result.status).toBe(POLICY_STATUS.VENCIDA_RECUPERABLE);
    expect(result.daysRemainingInWindow).toBe(0);
  });

  it('el día 31 post-vencimiento ya se considera perdida', () => {
    const today = new Date(2026, 6, 1); // 1 jul 2026
    const expiration = new Date(2026, 4, 31); // 31 may 2026 -> 31 días antes
    const result = computePolicyStatus(expiration, today);

    expect(result.status).toBe(POLICY_STATUS.VENCIDA_PERDIDA);
    expect(result.daysRemainingInWindow).toBeNull();
  });

  it('la urgencia es monotónica: una póliza con menos días de ventana es siempre más urgente que una con más, sin importar si todavía no venció', () => {
    const today = new Date(2026, 5, 15);

    // Vence en 4 días (dentro del aviso de "por vencer").
    const porVencer = computePolicyStatus(new Date(2026, 5, 19), today);
    // Vencida hace 25 días: quedan 5 días de ventana.
    const recuperableCritica = computePolicyStatus(new Date(2026, 4, 21), today);

    expect(porVencer.status).toBe(POLICY_STATUS.POR_VENCER);
    expect(recuperableCritica.status).toBe(POLICY_STATUS.VENCIDA_RECUPERABLE);
    // La recuperable a 5 días de perderse para siempre debe ordenarse
    // antes (más urgente) que una que apenas va a vencer en 4 días.
    expect(recuperableCritica.urgencyRank).toBeLessThan(porVencer.urgencyRank);
  });
});
