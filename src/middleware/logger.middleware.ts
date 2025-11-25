/**
 * Logging middleware and utility
 * Provides structured logging for requests, responses, and errors
 */

import type { Request, Response, NextFunction } from 'express';

/**
 * Logger utility for consistent logging across the application
 */
export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => {
    const timestamp = new Date().toISOString();
    const metaStr = meta ? ` | ${JSON.stringify(meta)}` : '';
    console.log(`${timestamp} | INFO | ${message}${metaStr}`);
  },

  error: (message: string, error?: Error, meta?: Record<string, unknown>) => {
    const timestamp = new Date().toISOString();
    const errorInfo = error ? { 
      name: error.name,
      message: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
     } : undefined;
    const metaStr = meta || errorInfo ? ` | ${JSON.stringify({ ...meta, error: errorInfo })}` : '';
    console.error(`${timestamp} | ERROR | ${message}${metaStr}`);
  },

  warn: (message: string, meta?: Record<string, unknown>) => {
    const timestamp = new Date().toISOString();
    const metaStr = meta ? ` | ${JSON.stringify(meta)}` : '';
    console.warn(`${timestamp} | WARN | ${message}${metaStr}`);
  },

  debug: (message: string, meta?: Record<string, unknown>) => {
    if (process.env.NODE_ENV === 'development') {
      const timestamp = new Date().toISOString();
      const metaStr = meta ? ` | ${JSON.stringify(meta)}` : '';
      console.debug(`${timestamp} | DEBUG | ${message}${metaStr}`);
    }
  },
};

/**
 * Request logging middleware
 * Logs all incoming requests and their responses
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();

  const requestId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  (req as any).requestId = requestId;

  // Log incoming request
  logger.info('Request', {
    requestId,
    method: req.method,
    path: req.path,
    query: req.query,
  });

  const originalSend = res.send;
  res.send = function (data): Response {
    const duration = Date.now() - startTime;

    if (res.statusCode >= 500) {
      logger.error('Response', undefined, {
        requestId,
        statusCode: res.statusCode,
        duration: `${duration}ms`,
        response: process.env.NODE_ENV === 'development' ? data : undefined,
      });
    } else if (res.statusCode >= 400) {
      logger.warn('Response', {
        requestId,
        statusCode: res.statusCode,
        duration: `${duration}ms`,
        response: process.env.NODE_ENV === 'development' ? data : undefined,
      });
    } else {
      logger.info('Response', {
        requestId,
        statusCode: res.statusCode,
        duration: `${duration}ms`,
      });
    }

    return originalSend.call(this, data);
  };

  next();
}
