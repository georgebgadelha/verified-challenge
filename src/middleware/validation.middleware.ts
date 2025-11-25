/**
 * Request validation middleware using Zod schemas
 */

import type { Request, Response, NextFunction } from 'express';
import { z, type ZodType } from 'zod';
import { logger } from './logger.middleware.js';

/**
 * Validation targets
 */
type ValidationTarget = 'body' | 'params' | 'query';

/**
 * Generic validation middleware factory
 * Creates middleware that validates request data against a Zod schema
 * @param schema - Zod schema to validate against
 * @param target - Request property to validate ('body', 'params', or 'query')
 * @returns Express middleware function
 */
export function validate(schema: ZodType, target: ValidationTarget = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const dataToValidate = req[target];

      const validatedData = schema.parse(dataToValidate);
      
      // For body and params, we can replace directly
      // For query, we need to use Object.assign since it's read-only
      if (target === 'query') {
        Object.assign(req.query, validatedData);
      } else {
        (req as any)[target] = validatedData;
      }

      logger.debug('Validation successful', {
        requestId: (req as any).requestId,
        target,
      });

      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        // Format Zod validation errors
        const errors = error.issues.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));

        logger.debug('Validation failed', {
          requestId: (req as any).requestId,
          target,
          errors,
        });

        res.status(400).json({
          status: 'error',
          message: 'Validation failed',
          errors,
        });
        return;
      }

      logger.error('Unexpected error during validation', error as Error, {
        target,
        data: req[target],
      });

      res.status(500).json({
        status: 'error',
        message: 'Internal server error during validation',
      });
    }
  };
}

/**
 * Convenience functions for specific validation targets
 */

/**
 * Validates request body against a Zod schema
 * @param schema - Zod schema to validate against
 * @returns Express middleware function
 */
export const validateBody = (schema: ZodType) => validate(schema, 'body');

/**
 * Validates request params against a Zod schema
 * @param schema - Zod schema to validate against
 * @returns Express middleware function
 */
export const validateParams = (schema: ZodType) => validate(schema, 'params');

/**
 * Validates request query against a Zod schema
 * @param schema - Zod schema to validate against
 * @returns Express middleware function
 */
export const validateQuery = (schema: ZodType) => validate(schema, 'query');
