// src/routes/polizas.js
import { Router } from 'express';
import {
  getAllPolizas,
  getPolizaById,
  getPolizasByClienteId,
  createPoliza,
  updatePoliza,
  deletePoliza,
  setContactada,
  setDeclinada,
  renovarPoliza,
} from '../services/polizaService.js';

export const polizasRouter = Router();

// GET /api/polizas  — todas las pólizas con datos del cliente incluidos
polizasRouter.get('/', (req, res) => {
  res.json(getAllPolizas());
});

// GET /api/polizas/:id
polizasRouter.get('/:id', (req, res) => {
  const poliza = getPolizaById(Number(req.params.id));
  if (!poliza) return res.status(404).json({ error: 'Póliza no encontrada' });
  res.json(poliza);
});

// GET /api/clientes/:clienteId/polizas
// También registrada en clientesRouter vía app.js para que la URL sea RESTful
polizasRouter.get('/by-cliente/:clienteId', (req, res) => {
  res.json(getPolizasByClienteId(Number(req.params.clienteId)));
});

// POST /api/polizas
polizasRouter.post('/', (req, res) => {
  const { cliente_id, aseguradora, fecha_vencimiento, tipo } = req.body;
  if (!cliente_id || !aseguradora || !fecha_vencimiento) {
    return res.status(400).json({
      error: 'cliente_id, aseguradora y fecha_vencimiento son obligatorios',
    });
  }
  const nueva = createPoliza({ cliente_id, tipo, aseguradora, fecha_vencimiento });
  res.status(201).json(nueva);
});

// PATCH /api/polizas/:id  — edición de datos descriptivos
polizasRouter.patch('/:id', (req, res) => {
  const actualizada = updatePoliza(Number(req.params.id), req.body);
  if (!actualizada) return res.status(404).json({ error: 'Póliza no encontrada' });
  res.json(actualizada);
});

// DELETE /api/polizas/:id
polizasRouter.delete('/:id', (req, res) => {
  const eliminada = deletePoliza(Number(req.params.id));
  if (!eliminada) return res.status(404).json({ error: 'Póliza no encontrada' });
  res.json({ message: 'Póliza eliminada', poliza: eliminada });
});

// ─── Acciones de negocio (verbos semánticos, no PATCH genérico) ──────────────

// POST /api/polizas/:id/contactar
// Registra que el asesor intentó contactar al cliente en este ciclo.
polizasRouter.post('/:id/contactar', (req, res) => {
  const { contactada } = req.body;
  if (typeof contactada !== 'boolean') {
    return res.status(400).json({ error: 'contactada debe ser true o false' });
  }
  const actualizada = setContactada(Number(req.params.id), contactada);
  if (!actualizada) return res.status(404).json({ error: 'Póliza no encontrada' });
  res.json(actualizada);
});

// POST /api/polizas/:id/declinar
// El cliente decide no renovar: saca la póliza de la cola de urgencia.
polizasRouter.post('/:id/declinar', (req, res) => {
  const { declinada } = req.body;
  if (typeof declinada !== 'boolean') {
    return res.status(400).json({ error: 'declinada debe ser true o false' });
  }
  const actualizada = setDeclinada(Number(req.params.id), declinada);
  if (!actualizada) return res.status(404).json({ error: 'Póliza no encontrada' });
  res.json(actualizada);
});

// POST /api/polizas/:id/renovar
// El cliente renueva: mueve fecha_vencimiento y reinicia contactada.
polizasRouter.post('/:id/renovar', (req, res) => {
  const { fecha_vencimiento } = req.body;
  if (!fecha_vencimiento || !/^\d{4}-\d{2}-\d{2}$/.test(fecha_vencimiento)) {
    return res.status(400).json({ error: 'fecha_vencimiento es obligatoria (YYYY-MM-DD)' });
  }
  const renovada = renovarPoliza(Number(req.params.id), fecha_vencimiento);
  if (!renovada) return res.status(404).json({ error: 'Póliza no encontrada' });
  res.json(renovada);
});
