import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { attachAuthUser } from './server/auth.ts';
import { CONFIG } from './server/config.ts';
import { getDb } from './server/db.ts';
import { adminRouter } from './server/routes/adminRoutes.ts';
import { aiRouter } from './server/routes/aiRoutes.ts';
import { authRouter } from './server/routes/authRoutes.ts';
import { bookingRouter } from './server/routes/bookingRoutes.ts';
import { mapsRouter } from './server/routes/mapsRoutes.ts';
import { notificationRouter } from './server/routes/notificationRoutes.ts';
import { socialRouter } from './server/routes/socialRoutes.ts';
import { travelMateRouter } from './server/routes/travelMateRoutes.ts';
import { travelRouter } from './server/routes/travelRoutes.ts';
import { attachMeetWebSocket } from './server/wsMeet.ts';

async function startServer() {
  getDb();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', attachAuthUser);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'travelgo-rose',
      database: 'sqlite',
      mode: 'simulated-aws-demo',
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/maps', mapsRouter);
  app.use('/api/social', socialRouter);
  app.use('/api/travel-mates', travelMateRouter);
  app.use('/api/search', travelRouter);
  app.use('/api/bookings', bookingRouter);
  app.use('/api/notifications', notificationRouter);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(CONFIG.distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(CONFIG.distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachMeetWebSocket(server);

  server.listen(CONFIG.port, '0.0.0.0', () => {
    console.log(`TravelGo Rose backend + web running on http://0.0.0.0:${CONFIG.port}`);
  });
}

startServer();
