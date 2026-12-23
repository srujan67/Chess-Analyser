import express from 'express';
import { createAnalysisRouter } from './routes/analysis.routes.js';
import { rateLimit } from 'express-rate-limit';
import { createAuthRouter } from './routes/auth.routes.js';
import { createRequireAuth } from './middleware/requireAuth.js';
import { clientIpRateLimitKey } from './middleware/clientIpRateLimitKey.js';
import { createAuthService } from './services/authService.js';
import chessCoachRouter from './routes/chessCoach.routes.js';
import gameAnalysisRouter from './routes/gameAnalysis.routes.js';
import healthRouter from './routes/health.routes.js';
import gameRouter from './routes/game.routes.js';

const app = express();
// Render's web-service load balancer is the single trusted ingress hop.
app.set('trust proxy', 1);
const authService = createAuthService();
const requireAuth = createRequireAuth(authService);

// Parse incoming JSON request bodies
app.use(express.json());

// API Routes
app.use('/api/health', healthRouter);
app.use('/api/auth', createAuthRouter({ authService }));
app.use(
  '/api/games/:gameId/analysis/:analysisId/moves/:moveId/explanation',
  chessCoachRouter,
);
app.use('/api/games/:gameId/analysis', gameAnalysisRouter);
app.use('/api/games', gameRouter);
app.use(
  '/api/analysis',
  requireAuth,
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: clientIpRateLimitKey,
    handler: (_req, res) => {
      res.status(429).json({
        error: 'Too Many Requests',
        message: 'Too many analysis requests. Try again later.',
      });
    },
  }),
  createAnalysisRouter(),
);

// 404 Handler for unknown routes
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.originalUrl}`,
  });
});

// Global error handling middleware (4 arguments required by Express)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const statusCode = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);

  res.status(statusCode).json({
    error: statusCode === 500 ? 'Internal Server Error' : 'Error',
    message,
  });
});

export default app;
