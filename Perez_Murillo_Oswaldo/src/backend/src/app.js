// src/app.js
//
// Factory de la app Express. Separado de server.js para que los tests
// puedan importar la app sin levantar el servidor de red.

import express from 'express';
import cors from 'cors';
import { clientesRouter } from './routes/clientes.js';
import { polizasRouter } from './routes/polizas.js';

export function createApp() {
  const app = express();

  // Middlewares
  app.use(cors());
  app.use(express.json());

  // Rutas
  app.use('/api/clientes', clientesRouter);
  app.use('/api/polizas', polizasRouter);

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // 404
  app.use((req, res) => {
    res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` });
  });

  // Error handler global
  app.use((err, req, res, _next) => {
    console.error('[Error]', err.message);
    res.status(500).json({ error: 'Error interno del servidor' });
  });

  return app;
}
