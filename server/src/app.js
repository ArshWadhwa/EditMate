/**
 * Express application factory configuring middleware, routes, and error handling.
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { authRouter } from './routes/auth.routes.js';
import { presetsRouter } from './routes/presets.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { rateLimit } from './middleware/rateLimit.js';
import { databaseState } from './db.js';

export function createApp({
  corsOrigins = [],
  databaseConfigured = true,
  verifyGoogleToken,
  googleClientId,
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: corsOrigins, allowedHeaders: ['Content-Type', 'Authorization', 'X-Client-Id'] }));
  app.use(express.json({ limit: '32kb' }));

  if (verifyGoogleToken) app.locals.verifyGoogleToken = verifyGoogleToken;
  if (googleClientId !== undefined) app.locals.googleClientId = googleClientId;

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      database: databaseConfigured ? databaseState() : 'not-configured',
    });
  });

  app.use('/api/auth', rateLimit({ max: 60 }), authRouter);
  app.use('/api/presets', rateLimit(), presetsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
