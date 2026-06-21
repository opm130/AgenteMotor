// src/services/polizaService.js
//
// Lógica de negocio de pólizas. Dos puntos críticos:
//
// 1. El estado NO se guarda en BD: se calcula en el frontend desde
//    fecha_vencimiento. El backend solo devuelve datos crudos.
//
// 2. Renovar = actualizar fecha_vencimiento + reiniciar contactada=0
//    en el mismo UPDATE. Regla de negocio explícita en código (no en trigger)
//    para que sea testeable y visible.

import { getDb } from '../db/connection.js';

const SELECT_WITH_CLIENTE = `
  SELECT
    p.id,
    p.cliente_id,
    c.nombre      AS client_name,
    c.telefono    AS client_phone,
    c.email       AS client_email,
    p.tipo        AS policy_type,
    p.aseguradora AS insurer,
    p.fecha_vencimiento AS expiration_date,
    p.contactada,
    p.declinada,
    p.created_at,
    p.updated_at
  FROM polizas p
  JOIN clientes c ON c.id = p.cliente_id
`;

export function getAllPolizas() {
  return getDb().prepare(`${SELECT_WITH_CLIENTE} ORDER BY p.fecha_vencimiento`).all();
}

export function getPolizaById(id) {
  return getDb().prepare(`${SELECT_WITH_CLIENTE} WHERE p.id = ?`).get(id) ?? null;
}

export function getPolizasByClienteId(clienteId) {
  return getDb()
    .prepare(`${SELECT_WITH_CLIENTE} WHERE p.cliente_id = ? ORDER BY p.fecha_vencimiento`)
    .all(clienteId);
}

export function createPoliza({ cliente_id, tipo = 'Auto', aseguradora, fecha_vencimiento }) {
  const { lastInsertRowid } = getDb()
    .prepare('INSERT INTO polizas (cliente_id, tipo, aseguradora, fecha_vencimiento) VALUES (?, ?, ?, ?)')
    .run(cliente_id, tipo ?? 'Auto', aseguradora, fecha_vencimiento);
  return getPolizaById(lastInsertRowid);
}

export function updatePoliza(id, fields) {
  const existing = getPolizaById(id);
  if (!existing) return null;
  getDb().prepare(
    'UPDATE polizas SET tipo = ?, aseguradora = ?, fecha_vencimiento = ? WHERE id = ?'
  ).run(
    fields.tipo ?? existing.policy_type,
    fields.aseguradora ?? existing.insurer,
    fields.fecha_vencimiento ?? existing.expiration_date,
    id
  );
  return getPolizaById(id);
}

export function deletePoliza(id) {
  const existing = getPolizaById(id);
  if (!existing) return null;
  getDb().prepare('DELETE FROM polizas WHERE id = ?').run(id);
  return existing;
}

// ─── Acciones de negocio ─────────────────────────────────────────────────────

export function setContactada(id, contactada) {
  if (!getPolizaById(id)) return null;
  getDb().prepare('UPDATE polizas SET contactada = ? WHERE id = ?').run(contactada ? 1 : 0, id);
  return getPolizaById(id);
}

export function setDeclinada(id, declinada) {
  if (!getPolizaById(id)) return null;
  getDb().prepare('UPDATE polizas SET declinada = ? WHERE id = ?').run(declinada ? 1 : 0, id);
  return getPolizaById(id);
}

/**
 * Renueva la póliza: mueve fecha_vencimiento y reinicia contactada + declinada.
 * Regla de negocio explícita: un ciclo nuevo empieza sin contacto previo.
 */
export function renovarPoliza(id, nueva_fecha_vencimiento) {
  if (!getPolizaById(id)) return null;
  getDb().prepare(
    'UPDATE polizas SET fecha_vencimiento = ?, contactada = 0, declinada = 0 WHERE id = ?'
  ).run(nueva_fecha_vencimiento, id);
  return getPolizaById(id);
}
