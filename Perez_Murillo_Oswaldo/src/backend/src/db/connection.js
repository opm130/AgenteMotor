// src/db/connection.js
//
// Adaptador de BD que normaliza el API de node:sqlite y node-sqlite3-wasm
// a una interfaz común: .run(...args), .get(...args), .all(...args).
// Los servicios siempre usan spread, nunca arrays.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = join(__dirname, 'schema.sql');
const DB_PATH = process.env.DB_PATH || join(__dirname, '../../agentemotor.db');

// Adapta un Statement de node-sqlite3-wasm al API spread de node:sqlite / better-sqlite3
function adaptStatement(stmt) {
  return {
    run: (...args) => stmt.run(args),
    get: (...args) => stmt.get(args) ?? null,
    all: (...args) => stmt.all(args),
  };
}

// Adapta una DB de node-sqlite3-wasm para que .prepare() devuelva statements adaptados
function adaptDb(db) {
  return {
    exec: (sql) => db.exec(sql),
    prepare: (sql) => adaptStatement(db.prepare(sql)),
    close: () => db.close(),
  };
}

function openDatabase(path) {
  // Intento 1: node:sqlite (Node 22+, built-in — API ya es spread-native)
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path);
    return db; // ya tiene el API correcto
  } catch {}
  // Intento 2: better-sqlite3 (producción, API spread-native)
  try {
    const Database = require('better-sqlite3');
    return new Database(path);
  } catch {}
  // Intento 3: node-sqlite3-wasm (usa arrays) — adaptamos al API spread
  const mod = require('node-sqlite3-wasm');
  const raw = new (mod.default?.Database ?? mod.Database)(path);
  return adaptDb(raw);
}

let _db = null;

export function getDb() {
  if (_db) return _db;
  _db = openDatabase(DB_PATH);
  _db.exec('PRAGMA foreign_keys = ON');
  if (process.env.NODE_ENV !== 'test') _db.exec('PRAGMA journal_mode = WAL');
  _db.exec(readFileSync(SCHEMA_PATH, 'utf-8'));
  return _db;
}

export function resetDb() {
  if (_db) { try { _db.close(); } catch {} _db = null; }
}
