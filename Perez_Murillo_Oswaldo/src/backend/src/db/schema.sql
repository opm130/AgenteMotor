-- db/schema.sql
--
-- Esquema relacional para el MVP de gestión de cartera de pólizas.
-- Supuestos documentados:
--   - MVP de un solo asesor (María): no hay tabla de asesores ni auth.
--   - La regla de 30 días post-vencimiento aplica a pólizas de auto en Colombia.
--   - El ESTADO de una póliza no se guarda como columna: se calcula siempre
--     desde fecha_vencimiento + "hoy". Así hay una sola fuente de verdad
--     (el frontend, vía domain/policyStatus.js) y nunca hay riesgo de que
--     el campo quede desincronizado.
--   - Renovar una póliza = actualizar fecha_vencimiento hacia adelante.
--     El backend reinicia contactada=0 en ese mismo UPDATE (regla de negocio
--     explícita en código, no en trigger SQL, para que sea testeable).

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;  -- mejor rendimiento en lecturas concurrentes

-- ──────────────────────────────────────────────────────────────────────────
-- Tabla clientes
-- ──────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS clientes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre      TEXT    NOT NULL,
    telefono    TEXT    NOT NULL,
    email       TEXT,
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ──────────────────────────────────────────────────────────────────────────
-- Tabla polizas
-- ──────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS polizas (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id          INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,

    -- Datos descriptivos de la póliza
    tipo                TEXT    NOT NULL DEFAULT 'Auto',
    aseguradora         TEXT    NOT NULL,

    -- La única fecha que necesitamos: del cálculo de estado/urgencia
    -- se encarga el frontend. Formato ISO 8601: YYYY-MM-DD.
    fecha_vencimiento   TEXT    NOT NULL,

    -- Gestión del ciclo de renovación
    -- contactada: el asesor ya hizo el intento en este ciclo.
    --   Se reinicia a 0 cada vez que se actualiza fecha_vencimiento
    --   (lógica en el backend, no en trigger).
    contactada          INTEGER NOT NULL DEFAULT 0 CHECK (contactada IN (0, 1)),

    -- declinada: el cliente ya dijo que no va a renovar.
    --   Saca la póliza de la cola de urgencia aunque el reloj siga corriendo.
    declinada           INTEGER NOT NULL DEFAULT 0 CHECK (declinada IN (0, 1)),

    created_at          TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at          TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ──────────────────────────────────────────────────────────────────────────
-- Índices
-- ──────────────────────────────────────────────────────────────────────────
-- La consulta más frecuente de la app: "dame todas las pólizas
-- con su cliente". Este índice hace que el JOIN sea O(log n).
CREATE INDEX IF NOT EXISTS idx_polizas_cliente_id ON polizas(cliente_id);

-- Para ordenar/filtrar por fecha sin escanear toda la tabla.
CREATE INDEX IF NOT EXISTS idx_polizas_fecha_vencimiento ON polizas(fecha_vencimiento);

-- Trigger: mantiene updated_at al día en cada UPDATE de polizas.
-- Es la única lógica que delegamos a SQLite (timestamp ≠ regla de negocio).
CREATE TRIGGER IF NOT EXISTS trg_polizas_updated_at
AFTER UPDATE ON polizas
FOR EACH ROW
BEGIN
    UPDATE polizas SET updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
    WHERE id = OLD.id;
END;
