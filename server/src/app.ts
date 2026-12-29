import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { envRouter } from './modules/env/env.routes.js';
import { projectsRouter } from './modules/projects/projects.routes.js';

export function createApp(): express.Express {
  const app = express();
  const helmetMiddleware = (
    typeof helmet === 'function'
      ? helmet
      : (helmet as unknown as { default: () => express.RequestHandler }).default
  ) as () => express.RequestHandler;

  app.use(helmetMiddleware());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        service: 'envguard-api',
        status: 'ok',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api', async (_req, _res, next) => {
    if (env.NODE_ENV === 'test') {
      next();
      return;
    }
    try {
      await connectDatabase();
      next();
    } catch (error) {
      next(error);
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/projects/:projectId', envRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
