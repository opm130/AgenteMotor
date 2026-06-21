// src/routes/clientes.js
import { Router } from 'express';
import {
  getAllClientes,
  getClienteById,
  createCliente,
  updateCliente,
  deleteCliente,
} from '../services/clienteService.js';

export const clientesRouter = Router();

// GET /api/clientes
clientesRouter.get('/', (req, res) => {
  res.json(getAllClientes());
});

// GET /api/clientes/:id
clientesRouter.get('/:id', (req, res) => {
  const cliente = getClienteById(Number(req.params.id));
  if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });
  res.json(cliente);
});

// POST /api/clientes
clientesRouter.post('/', (req, res) => {
  const { nombre, telefono, email } = req.body;
  if (!nombre || !telefono) {
    return res.status(400).json({ error: 'nombre y telefono son obligatorios' });
  }
  const nuevo = createCliente({ nombre, telefono, email });
  res.status(201).json(nuevo);
});

// PATCH /api/clientes/:id
clientesRouter.patch('/:id', (req, res) => {
  const actualizado = updateCliente(Number(req.params.id), req.body);
  if (!actualizado) return res.status(404).json({ error: 'Cliente no encontrado' });
  res.json(actualizado);
});

// DELETE /api/clientes/:id
clientesRouter.delete('/:id', (req, res) => {
  const eliminado = deleteCliente(Number(req.params.id));
  if (!eliminado) return res.status(404).json({ error: 'Cliente no encontrado' });
  res.json({ message: 'Cliente eliminado', cliente: eliminado });
});
