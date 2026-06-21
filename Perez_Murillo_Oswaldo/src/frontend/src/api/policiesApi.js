// api/policiesApi.js
//
// Capa de acceso a datos: habla con el backend real en /api/polizas.
// hooks/usePolicies.js no sabe ni le importa que esto sea fetch — solo
// conoce las firmas de estas funciones.
//
// En desarrollo, Vite redirige /api/* a http://localhost:3000 (ver
// vite.config.js), así que no hace falta CORS ni hardcodear el host.

const BASE_URL = '/api/polizas';

async function handleResponse(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Error ${res.status} al comunicarse con el backend`);
  }
  return res.json();
}

export async function getPolicies() {
  const res = await fetch(BASE_URL);
  return handleResponse(res);
}

export async function setContactada(policyId, contactada) {
  const res = await fetch(`${BASE_URL}/${policyId}/contactar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contactada }),
  });
  return handleResponse(res);
}

export async function setDeclinada(policyId, declinada) {
  const res = await fetch(`${BASE_URL}/${policyId}/declinar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ declinada }),
  });
  return handleResponse(res);
}

export async function renovarPoliza(policyId, fecha_vencimiento) {
  const res = await fetch(`${BASE_URL}/${policyId}/renovar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fecha_vencimiento }),
  });
  return handleResponse(res);
}
