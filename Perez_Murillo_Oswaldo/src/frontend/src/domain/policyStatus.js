// domain/policyStatus.js
//
// Única fuente de verdad del estado de una póliza. Ningún componente de la UI
// debe calcular "¿está vencida?" o "¿cuántos días faltan?" por su cuenta:
// todos consumen el resultado de computePolicyStatus(). Si el umbral
// regulatorio cambia (hoy son 30 días en Colombia), se cambia en un solo
// lugar y se propaga a toda la app.

export const WARNING_DAYS_BEFORE_EXPIRATION = 5;
export const RENEWAL_WINDOW_DAYS = 30; // ventana legal de renovación post-vencimiento en Colombia

export const POLICY_STATUS = {
  VIGENTE: 'vigente',
  POR_VENCER: 'por_vencer',
  VENCIDA_RECUPERABLE: 'vencida_recuperable',
  VENCIDA_PERDIDA: 'vencida_perdida',
};

export const STATUS_META = {
  [POLICY_STATUS.VIGENTE]: {
    label: 'Vigente',
    tone: 'vigente',
    description: 'Sin acción requerida.',
  },
  [POLICY_STATUS.POR_VENCER]: {
    label: 'Por vencer',
    tone: 'por_vencer',
    description: `Vence en los próximos ${WARNING_DAYS_BEFORE_EXPIRATION} días.`,
  },
  [POLICY_STATUS.VENCIDA_RECUPERABLE]: {
    label: 'Vencida — recuperable',
    tone: 'recuperable',
    description: `Dentro de la ventana de ${RENEWAL_WINDOW_DAYS} días. Renovación aún cuenta como la misma contratación.`,
  },
  [POLICY_STATUS.VENCIDA_PERDIDA]: {
    label: 'Perdida',
    tone: 'perdida',
    description: 'Fuera de la ventana de renovación. El asesor ya compite con cualquier intermediario.',
  },
};

function daysBetween(dateA, dateB) {
  const msPerDay = 1000 * 60 * 60 * 24;
  // Normalizamos a medianoche para que la hora/zona horaria no distorsione el conteo de días.
  const a = new Date(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
  const b = new Date(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
  return Math.round((b - a) / msPerDay);
}

/**
 * Calcula el estado de una póliza y todo lo que la UI necesita para
 * representarla, a partir únicamente de su fecha de vencimiento.
 *
 * Diseño clave: "urgencyRank" es una escala continua de 0 a (30 + WARNING_DAYS)
 * que cruza los estados "por_vencer" y "vencida_recuperable" como si fueran
 * la misma cola de prioridad. 0 = a punto de perderse para siempre.
 * Esto evita que la cola de trabajo de María se divida en bandejas separadas:
 * todo lo accionable se ordena por una sola métrica de "qué tan cerca está
 * de perderse este cliente".
 */
export function computePolicyStatus(expirationDate, today = new Date()) {
  const exp = expirationDate instanceof Date ? expirationDate : new Date(expirationDate);
  const daysSinceExpiration = daysBetween(exp, today);

  // Caso 1: ya pasó la ventana de renovación. Ya no hay acción posible.
  if (daysSinceExpiration > RENEWAL_WINDOW_DAYS) {
    return {
      status: POLICY_STATUS.VENCIDA_PERDIDA,
      daysSinceExpiration,
      daysRemainingInWindow: null,
      daysUntilExpiration: null,
      urgencyRank: null,
    };
  }

  // Caso 2: ya venció, pero sigue dentro de los 30 días.
  if (daysSinceExpiration >= 0) {
    const daysRemainingInWindow = RENEWAL_WINDOW_DAYS - daysSinceExpiration;
    return {
      status: POLICY_STATUS.VENCIDA_RECUPERABLE,
      daysSinceExpiration,
      daysRemainingInWindow,
      daysUntilExpiration: 0,
      urgencyRank: daysRemainingInWindow,
    };
  }

  const daysUntilExpiration = -daysSinceExpiration;

  // Caso 3: todavía no vence, pero está dentro de la ventana de aviso.
  if (daysUntilExpiration <= WARNING_DAYS_BEFORE_EXPIRATION) {
    return {
      status: POLICY_STATUS.POR_VENCER,
      daysSinceExpiration,
      daysRemainingInWindow: null,
      daysUntilExpiration,
      // Continuamos la misma escala: el día de vencimiento (daysUntilExpiration=0)
      // empalma exactamente con daysRemainingInWindow=30 del caso anterior.
      urgencyRank: RENEWAL_WINDOW_DAYS + daysUntilExpiration,
    };
  }

  // Caso 4: vigente, sin urgencia.
  return {
    status: POLICY_STATUS.VIGENTE,
    daysSinceExpiration,
    daysRemainingInWindow: null,
    daysUntilExpiration,
    urgencyRank: null,
  };
}

export function isActionable(status) {
  return status === POLICY_STATUS.POR_VENCER || status === POLICY_STATUS.VENCIDA_RECUPERABLE;
}

/** Posición de 0 a 1 dentro de la línea de tiempo completa (aviso -> vencimiento -> límite de ventana). */
export function urgencyProgress(urgencyRank) {
  if (urgencyRank === null || urgencyRank === undefined) return null;
  const max = RENEWAL_WINDOW_DAYS + WARNING_DAYS_BEFORE_EXPIRATION;
  return 1 - urgencyRank / max;
}
