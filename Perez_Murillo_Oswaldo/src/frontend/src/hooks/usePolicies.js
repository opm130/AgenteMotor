// hooks/usePolicies.js
//
// Punto donde se cruzan datos (api/) y reglas de negocio (domain/).
// Devuelve todo ya derivado: los componentes de presentación solo reciben
// props y pintan, nunca vuelven a calcular fechas ni umbrales.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getPolicies, setContactada, setDeclinada } from '../api/policiesApi';
import { computePolicyStatus, isActionable, POLICY_STATUS, urgencyProgress } from '../domain/policyStatus';

export function usePolicies() {
  const [rawPolicies, setRawPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPolicies();
      setRawPolicies(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const policies = useMemo(
    () =>
      rawPolicies.map((policy) => {
        const computed = computePolicyStatus(policy.expiration_date);
        return { ...policy, ...computed, progress: urgencyProgress(computed.urgencyRank) };
      }),
    [rawPolicies]
  );

  // Una póliza declinada sale de la cola de urgencia aunque el reloj siga
  // corriendo: el cliente ya dijo que no, no tiene sentido seguir
  // mostrándola como algo por gestionar.
  const actionableQueue = useMemo(
    () =>
      policies
        .filter((p) => isActionable(p.status) && !p.declinada)
        .sort((a, b) => a.urgencyRank - b.urgencyRank),
    [policies]
  );

  const vigentes = useMemo(
    () => policies.filter((p) => p.status === POLICY_STATUS.VIGENTE),
    [policies]
  );

  const perdidas = useMemo(
    () => policies.filter((p) => p.status === POLICY_STATUS.VENCIDA_PERDIDA),
    [policies]
  );

  const summary = useMemo(
    () => ({
      vigente: vigentes.length,
      por_vencer: policies.filter((p) => p.status === POLICY_STATUS.POR_VENCER && !p.declinada).length,
      vencida_recuperable: policies.filter((p) => p.status === POLICY_STATUS.VENCIDA_RECUPERABLE && !p.declinada).length,
      vencida_perdida: perdidas.length,
    }),
    [policies, vigentes, perdidas]
  );

  const toggleContactada = useCallback(async (policyId, contactada) => {
    // Optimista: actualizamos la UI antes de que responda el backend.
    setRawPolicies((prev) =>
      prev.map((p) => (p.id === policyId ? { ...p, contactada } : p))
    );
    try {
      await setContactada(policyId, contactada);
    } catch (err) {
      load(); // si falla, recargamos desde el backend para no quedar desincronizados
    }
  }, [load]);

  const toggleDeclinada = useCallback(async (policyId, declinada) => {
    setRawPolicies((prev) =>
      prev.map((p) => (p.id === policyId ? { ...p, declinada } : p))
    );
    try {
      await setDeclinada(policyId, declinada);
    } catch (err) {
      load();
    }
  }, [load]);

  return {
    actionableQueue,
    vigentes,
    perdidas,
    summary,
    loading,
    error,
    toggleContactada,
    toggleDeclinada,
    refresh: load,
  };
}
