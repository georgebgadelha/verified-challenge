/**
 * Order Management System API
 * Main application entry point with Express server setup
 */

import express, { type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger.config.js';
import orderRoutes from './routes/order.routes.js';
import authRoutes from './routes/auth.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { requestLogger, logger } from './middleware/logger.middleware.js';
import { globalRateLimiter } from './middleware/rate-limit.middleware.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Trust proxy - Required for rate limiting behind reverse proxy/load balancer
// This allows Express to correctly read client IP from X-Forwarded-For header
// Set to 1 if behind a single proxy (nginx, Docker, etc.)
// In production, configure based on your infrastructure
app.set('trust proxy', 1);

// Middleware
app.use(express.json());
app.use(requestLogger); // Add request logging
app.use(globalRateLimiter); // Global rate limiter (200 req/15min, skips /health and /api-docs)

// Swagger Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Order Management API Docs',
}));

/**
 * @openapi
 * /health:
 *   get:
 *     tags:
 *       - Health
 *     summary: Health check endpoint
 *     description: Check if the API is running
 *     responses:
 *       200:
 *         description: API is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 uptime:
 *                   type: number
 *                   example: 123.456
 *                 environment:
 *                   type: string
 *                   example: development
 */
// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// API Routes v1
// Routes are versioned to allow backward compatibility when introducing breaking changes
// Future versions can be added as: /api/v2/auth, /api/v2/orders, etc.
const API_VERSION = 'v1';
app.use(`/api/${API_VERSION}/auth`, authRoutes);
app.use(`/api/${API_VERSION}/orders`, orderRoutes);

// 404 handler (must be after all routes)
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(errorHandler);

app.listen(PORT, () => {
  logger.info('Server started', {
    port: PORT,
    environment: process.env.NODE_ENV || 'development',
  });
});

export default app;