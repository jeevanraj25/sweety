import express from 'express';
import cors from 'cors';
import { pool } from './db/pool.js';
import authRoutes from './routes/authRoutes.js';
import readingRoutes from './routes/readingRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:3000',
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    return res.status(200).json({ status: 'ok', service: 'sweety-api' });
  });

  app.get('/api/health/db', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      return res.status(200).json({ status: 'ok', database: 'connected' });
    } catch (error) {
      console.log(error);
      return res.status(500).json({ error: error.message || 'Database connection failed.' });
    }
  });



  app.use('/api/auth', authRoutes);
  app.use('/api/readings', readingRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/doctor', doctorRoutes);



  return app;
}
