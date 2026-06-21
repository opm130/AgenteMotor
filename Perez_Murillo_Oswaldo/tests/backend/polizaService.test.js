import { describe, it, expect, beforeEach } from 'vitest';
import { getDb } from '../src/db/connection.js';
import {
  createPoliza, setContactada, setDeclinada,
  renovarPoliza, getPolizaById,
} from '../src/services/polizaService.js';

function setupDb() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL,
      telefono TEXT NOT NULL, email TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
    CREATE TABLE IF NOT EXISTS polizas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
      tipo TEXT NOT NULL DEFAULT 'Auto', aseguradora TEXT NOT NULL,
      fecha_vencimiento TEXT NOT NULL,
      contactada INTEGER NOT NULL DEFAULT 0 CHECK (contactada IN (0,1)),
      declinada  INTEGER NOT NULL DEFAULT 0 CHECK (declinada  IN (0,1)),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
    DELETE FROM polizas;
    DELETE FROM clientes;
    DELETE FROM sqlite_sequence WHERE name IN ('clientes','polizas');
  `);
  db.prepare('INSERT INTO clientes (id, nombre, telefono) VALUES (?, ?, ?)').run(1, 'Test', '300');
}

beforeEach(() => setupDb());

describe('renovarPoliza', () => {
  it('actualiza fecha_vencimiento a la nueva fecha', () => {
    const p = createPoliza({ cliente_id: 1, aseguradora: 'Sura', fecha_vencimiento: '2026-01-01' });
    expect(renovarPoliza(p.id, '2027-01-01').expiration_date).toBe('2027-01-01');
  });

  it('reinicia contactada=0 al renovar aunque estuviera en 1', () => {
    const p = createPoliza({ cliente_id: 1, aseguradora: 'Allianz', fecha_vencimiento: '2026-05-01' });
    setContactada(p.id, true);
    expect(getPolizaById(p.id).contactada).toBe(1);
    expect(renovarPoliza(p.id, '2027-05-01').contactada).toBe(0);
  });

  it('reinicia declinada=0 al renovar', () => {
    const p = createPoliza({ cliente_id: 1, aseguradora: 'Mapfre', fecha_vencimiento: '2026-03-15' });
    setDeclinada(p.id, true);
    expect(renovarPoliza(p.id, '2027-03-15').declinada).toBe(0);
  });

  it('retorna null si la póliza no existe', () => {
    expect(renovarPoliza(99999, '2027-01-01')).toBeNull();
  });
});

describe('setDeclinada', () => {
  it('marca la póliza como declinada', () => {
    const p = createPoliza({ cliente_id: 1, aseguradora: 'Liberty', fecha_vencimiento: '2026-06-01' });
    expect(setDeclinada(p.id, true).declinada).toBe(1);
  });

  it('permite desmarcar declinada si el cliente cambia de opinión', () => {
    const p = createPoliza({ cliente_id: 1, aseguradora: 'Bolívar', fecha_vencimiento: '2026-07-01' });
    setDeclinada(p.id, true);
    expect(setDeclinada(p.id, false).declinada).toBe(0);
  });
});
