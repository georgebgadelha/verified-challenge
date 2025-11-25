/**
 * Global error handling middleware
 */

import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/custom-errors.js';
import { logger } from './logger.middleware.js';

/**
 * Global error handler middleware
 * Handles all errors thrown in the application
 * @param error - Error object thrown in the application
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function errorHandler(
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Default error values
  let statusCode = 500;
  let message = 'Internal server error';
  let isOperational = false;

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    isOperational = error.isOperational;
  }

  logger.error('Error occurred', error, {
    requestId: (req as any).requestId,
    statusCode,
    path: req.path,
    method: req.method,
    isOperational,
  });

  const errorResponse: {
    status: string;
    message: string;
    stack?: string;
  } = {
    status: 'error',
    message,
  };

  // Include stack trace in development
  if (process.env.NODE_ENV === 'development' && error.stack) {
    errorResponse.stack = error.stack;
  }

  res.status(statusCode).json(errorResponse);
}

/**
 * 404 Not Found handler
 * Catches all requests to undefined routes
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function notFoundHandler(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  res.status(404).json({
    status: 'error',
    message: `Route ${req.method} ${req.path} not found`,
  });
}
