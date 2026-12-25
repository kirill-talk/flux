import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import fs from 'node:fs';
import path from 'node:path';
import { createAuthRouter } from './routes/auth.routes.js';
import { createPublicRouter } from './routes/public.routes.js';
import { createScheduleRouter } from './routes/schedule.routes.js';
import { createRelayRouter } from './routes/relay.routes.js';
import { createTelemetryRouter } from './routes/telemetry.routes.js';

export function createApp(ctx, options = {}) {
  const app = express();
  const clientDist = options.clientDist || path.resolve('client/dist');
  const downloadsDir = options.downloadsDir || path.resolve('downloads');
  const assetlinksPath = options.assetlinksPath || path.resolve('assetlinks.json');

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));
  app.use(morgan('tiny', { skip: (req) => req.path === '/api/health' }));

  const appOrigins = [process.env.APP_DOMAIN, process.env.PROD_PUBLIC_URL]
    .map((s) => (s || '').trim()).filter(Boolean)
    .map((s) => (s.startsWith('http') ? s : `https://${s}`));
  const extraOrigins = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const allowedSet = new Set([
    ...appOrigins,
    'http://localhost:5173', 'http://127.0.0.1:5173',
    ...extraOrigins,
  ]);

  app.use((req, res, next) => {
    if (req.method === 'OPTIONS') res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(cors({
    credentials: true,
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (allowedSet.has(origin)) return cb(null, true);
      return cb(null, false);
    },
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Flux-Relay-Token', 'Cache-Control', 'Pragma'],
  }));

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  const { permissions, sessionStore } = ctx;
  app.use(permissions.attachSession);
  app.use('/api/internal/relay', createRelayRouter({
    dongleClient: ctx.dongleClient, samplesReadRepo: ctx.samplesReadRepo, sourceStateService: ctx.sourceStateService,
  }));
  app.use('/api', createAuthRouter({ permissions, sessionStore, ttlDays: Number(process.env.SESSION_TTL_DAYS || 14) }));
  app.use('/api', createPublicRouter({ liveAggregator: ctx.liveAggregator, permissions, role: ctx.role }));
  app.use('/api', createScheduleRouter({ scheduleService: ctx.scheduleService }));
  app.use('/api/telemetry', createTelemetryRouter({
    historyService: ctx.historyService, liveAggregator: ctx.liveAggregator,
    sourceStateService: ctx.sourceStateService, permissions, dongleClient: ctx.dongleClient,
  }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  app.get('/.well-known/assetlinks.json', (_req, res) => {
    res.set('Content-Type', 'application/json');
    res.set('Cache-Control', 'public, max-age=300');
    try { return res.send(fs.readFileSync(assetlinksPath, 'utf8')); } catch { return res.json([]); }
  });

  app.use('/downloads', express.static(downloadsDir, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('.apk')) res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      if (filePath.endsWith('.json')) res.setHeader('Cache-Control', 'no-store');
    },
  }));

  app.use(express.static(clientDist, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html') || filePath.endsWith('sw.js') || filePath.includes('manifest')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/downloads')) return next();
    res.sendFile(path.join(clientDist, 'index.html'), (err) => {
      if (err && !res.headersSent) res.status(404).send('Frontend build not ready. Run npm run build.');
    });
  });

  return app;
}

