// components/Dashboard.jsx
//
// Contenedor (la mitad "Container" del patrón Presentational/Container).
// Las tarjetas de resumen SON el filtro: no hay una barra de tabs separada
// duplicando la misma decisión. Toda la lógica de "qué tarjeta está activa
// y qué se ve abajo" vive aquí; toda la lógica de "qué significa cada
// póliza" vive en domain/.

import { useMemo, useState } from 'react';
import { usePolicies } from '../hooks/usePolicies';
import { SummaryCard } from './presentational/SummaryCard';
import { PolicyTable } from './presentational/PolicyTable';
import { LostLog } from './presentational/LostLog';
import { POLICY_STATUS } from '../domain/policyStatus';

// tone (lo que usan las tarjetas) -> status real del dominio.
const TONE_TO_STATUS = {
  vigente: POLICY_STATUS.VIGENTE,
  por_vencer: POLICY_STATUS.POR_VENCER,
  recuperable: POLICY_STATUS.VENCIDA_RECUPERABLE,
  perdida: POLICY_STATUS.VENCIDA_PERDIDA,
};

export function Dashboard() {
  const { actionableQueue, vigentes, perdidas, summary, loading, error, toggleContactada, toggleDeclinada } = usePolicies();
  const [activeFilter, setActiveFilter] = useState(null); // null = vista por defecto (toda la cola accionable)

  const handleCardClick = (tone) => {
    setActiveFilter((current) => (current === tone ? null : tone));
  };

  const visiblePolicies = useMemo(() => {
    if (activeFilter === null) return actionableQueue; // por_vencer + recuperable, ya ordenada por urgencia
    if (activeFilter === 'vigente') return vigentes;
    if (activeFilter === 'perdida') return perdidas;
    const status = TONE_TO_STATUS[activeFilter];
    return actionableQueue.filter((p) => p.status === status);
  }, [activeFilter, actionableQueue, vigentes, perdidas]);

  if (loading) return <p className="dashboard__loading">Cargando cartera…</p>;
  if (error) return <p className="dashboard__error">No se pudo cargar la cartera. Intenta de nuevo.</p>;

  return (
    <div className="dashboard">
      <header className="dashboard__header">
        <h1>Cartera de pólizas</h1>
        <p className="dashboard__subtitle">
          La meta es simple: ninguna póliza debería llegar nunca a "perdida". Haz clic en una tarjeta para filtrar.
        </p>
      </header>

      <section className="dashboard__summary">
        <SummaryCard
          label="Vigentes"
          count={summary.vigente}
          tone="vigente"
          active={activeFilter === 'vigente'}
          onClick={() => handleCardClick('vigente')}
        />
        <SummaryCard
          label="Por vencer"
          count={summary.por_vencer}
          tone="por_vencer"
          hint="próximos 5 días"
          active={activeFilter === 'por_vencer'}
          onClick={() => handleCardClick('por_vencer')}
        />
        <SummaryCard
          label="Vencidas — recuperables"
          count={summary.vencida_recuperable}
          tone="recuperable"
          hint="dentro de la ventana de 30 días"
          active={activeFilter === 'recuperable'}
          onClick={() => handleCardClick('recuperable')}
        />
        <SummaryCard
          label="Perdidas"
          count={summary.vencida_perdida}
          tone="perdida"
          hint="esto debería ser siempre 0"
          active={activeFilter === 'perdida'}
          onClick={() => handleCardClick('perdida')}
        />
      </section>

      {activeFilter !== null && (
        <button type="button" className="dashboard__clear-filter" onClick={() => setActiveFilter(null)}>
          ← Ver toda la cola por gestionar
        </button>
      )}

      <section className="dashboard__content">
        {activeFilter === 'perdida' ? (
          <LostLog policies={perdidas} />
        ) : (
          <PolicyTable
            policies={visiblePolicies}
            onToggleContactada={toggleContactada}
            onToggleDeclinada={toggleDeclinada}
            emptyMessage="No hay pólizas en esta categoría en este momento."
          />
        )}
      </section>
    </div>
  );
}
