// src/db/init.js — Inicializa la BD y siembra datos de ejemplo.
// Uso: npm run init-db [--no-seed]

import { getDb } from './connection.js';

function isoOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const CLIENTES = [
  ['Laura Méndez',        '3001234567', 'laura@email.com'],
  ['Carlos Restrepo',     '3009876543', null],
  ['Diana Cárdenas',      '3112223344', 'diana@email.com'],
  ['Jorge Salazar',       '3123456789', null],
  ['Patricia Gómez',      '3145556677', 'patricia@email.com'],
  ['Andrés Pineda',       '3187778899', null],
  ['María Fernanda Ruiz', '3201112233', 'mfruiz@email.com'],
  ['Felipe Ortiz',        '3219998877', null],
  ['Sandra Lozano',       '3231231234', 'slozano@email.com'],
  ['Ricardo Vélez',       '3244445566', null],
  ['Natalia Quintero',    '3256667788', 'nquintero@email.com'],
  ['Gustavo Pardo',       '3267778899', null],
  ['Claudia Henao',       '3278889900', 'chenao@email.com'],
];

function getPolizas() {
  return [
    [1,  'Auto', 'Sura',          isoOffset(45),  0, 0],
    [2,  'Auto', 'Allianz',       isoOffset(60),  0, 0],
    [3,  'Auto', 'Mapfre',        isoOffset(90),  0, 0],
    [4,  'Auto', 'Sura',          isoOffset(4),   1, 0],
    [5,  'Auto', 'Liberty',       isoOffset(1),   0, 0],
    [6,  'Auto', 'Bolívar',       isoOffset(3),   1, 0],
    [7,  'Auto', 'Sura',          isoOffset(-2),  0, 0],
    [8,  'Auto', 'Axa Colpatria', isoOffset(-10), 1, 0],
    [9,  'Auto', 'Mapfre',        isoOffset(-22), 0, 0],
    [10, 'Auto', 'Previsora',     isoOffset(-28), 0, 0],
    [11, 'Auto', 'Sura',          isoOffset(-29), 0, 0],
    [12, 'Auto', 'Allianz',       isoOffset(-35), 1, 0],
    [13, 'Auto', 'Liberty',       isoOffset(-50), 0, 0],
  ];
}

function seed(db) {
  db.exec('DELETE FROM polizas');
  db.exec('DELETE FROM clientes');
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('clientes','polizas')");

  const insCliente = db.prepare('INSERT INTO clientes (nombre, telefono, email) VALUES (?, ?, ?)');
  for (const c of CLIENTES) insCliente.run(...c);

  const insPoliza = db.prepare(
    'INSERT INTO polizas (cliente_id, tipo, aseguradora, fecha_vencimiento, contactada, declinada) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const p of getPolizas()) insPoliza.run(...p);

  console.log(`  Sembrados ${CLIENTES.length} clientes y ${getPolizas().length} pólizas.`);
}

const noSeed = process.argv.includes('--no-seed');
console.log('\nInicializando base de datos…');
const db = getDb();
console.log('  Schema aplicado.');
if (!noSeed) seed(db); else console.log('  Seed omitido.');
console.log('  Listo.\n');
