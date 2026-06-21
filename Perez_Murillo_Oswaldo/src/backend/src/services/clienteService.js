// src/services/clienteService.js
import { getDb } from '../db/connection.js';

export function getAllClientes() {
  return getDb().prepare('SELECT * FROM clientes ORDER BY nombre').all();
}

export function getClienteById(id) {
  return getDb().prepare('SELECT * FROM clientes WHERE id = ?').get(id) ?? null;
}

export function createCliente({ nombre, telefono, email = null }) {
  const db = getDb();
  const { lastInsertRowid } = db
    .prepare('INSERT INTO clientes (nombre, telefono, email) VALUES (?, ?, ?)')
    .run(nombre, telefono, email);
  return getClienteById(lastInsertRowid);
}

export function updateCliente(id, { nombre, telefono, email }) {
  const existing = getClienteById(id);
  if (!existing) return null;
  getDb().prepare('UPDATE clientes SET nombre = ?, telefono = ?, email = ? WHERE id = ?')
    .run(nombre ?? existing.nombre, telefono ?? existing.telefono,
         email !== undefined ? email : existing.email, id);
  return getClienteById(id);
}

export function deleteCliente(id) {
  const existing = getClienteById(id);
  if (!existing) return null;
  getDb().prepare('DELETE FROM clientes WHERE id = ?').run(id);
  return existing;
}
