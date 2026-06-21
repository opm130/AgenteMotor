// components/presentational/LostLog.jsx
//
// Deliberadamente NO es una PolicyTable con props distintas. Una póliza
// perdida no tiene checkbox de "gestionada" ni gauge de urgencia: ya no hay
// nada que hacer. Darle la misma forma visual que la cola de trabajo
// activa la convertiría en "otra bandeja más", y el objetivo de este
// dashboard es que esta lista casi nunca tenga filas. Por eso se ve y se
// siente como un registro, no como una tarea pendiente.

export function LostLog({ policies }) {
  if (policies.length === 0) {
    return (
      <p className="lost-log__empty">
        Ninguna póliza ha salido de la ventana de renovación. Así debe mantenerse.
      </p>
    );
  }

  return (
    <ul className="lost-log">
      {policies.map((policy) => (
        <li key={policy.id} className="lost-log__item">
          <span className="lost-log__client">{policy.client_name}</span>
          <span className="lost-log__detail">
            {policy.policy_type} · {policy.insurer} · vencida hace {policy.daysSinceExpiration} días
          </span>
        </li>
      ))}
    </ul>
  );
}
