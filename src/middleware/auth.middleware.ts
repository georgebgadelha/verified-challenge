/**
 * Authentication and authorization middleware
 * Handles JWT validation and role-based access control
 */

import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { JWTPayload, AuthenticatedUser } from '../types/auth.types.js';
import { logger } from './logger.middleware.js';

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Authentication middleware
 * Validates JWT token and attaches user to request
 * @returns Express middleware function
 */
export function authenticate() {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      logger.debug('Authentication middleware called', {
        requestId: (req as any).requestId,
        path: req.path,
        method: req.method,
      });

      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          status: 'error',
          message: 'Missing or invalid authorization header',
        });
        return;
      }

      const token = authHeader.substring(7); // Remove 'Bearer ' prefix

      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        logger.error('JWT_SECRET environment variable is not set');
        res.status(500).json({
          status: 'error',
          message: 'Authentication configuration error',
        });
        return;
      }

      const decoded = jwt.verify(token, jwtSecret) as JWTPayload;

      // Attach user to request
      req.user = {
        id: decoded.id,
        email: decoded.email,
        role: decoded.role,
      };

      logger.debug('User authenticated successfully', {
        requestId: (req as any).requestId,
        userId: decoded.id,
        userRole: decoded.role,
      });

      next();
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        res.status(401).json({
          status: 'error',
          message: 'Invalid or expired token',
        });
        return;
      }

      logger.error('Authentication error', error as Error);
      res.status(500).json({
        status: 'error',
        message: 'Authentication failed',
      });
    }
  };
}

/**
 * Authorization middleware
 * Checks if authenticated user has required role
 * @param allowedRoles - List of roles that can access the route
 * @returns Express middleware function
 */
export function authorize(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    logger.debug('Authorization check', {
      requestId: (req as any).requestId,
      userRole: req.user?.role,
      allowedRoles,
    });

    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn('Authorization failed', {
        userId: req.user.id,
        userRole: req.user.role,
        requiredRoles: allowedRoles,
      });

      res.status(403).json({
        status: 'error',
        message: 'Insufficient permissions',
      });
      return;
    }

    next();
  };
}

/**
 * Validates X-Registration-Key header for user registration
 * @returns Express middleware function
 */
export function validateRegistrationKey() {
  return (req: Request, res: Response, next: NextFunction): void => {
    const registrationKey = req.headers['x-registration-key'];
    const validKey = process.env.REGISTRATION_KEY;

    if (!validKey) {
      logger.error('REGISTRATION_KEY environment variable is not set');
      res.status(500).json({
        status: 'error',
        message: 'Registration configuration error',
      });
      return;
    }

    if (!registrationKey || registrationKey !== validKey) {
      logger.warn('Invalid registration key attempt', {
        ip: req.ip,
        providedKey: registrationKey ? '***' : 'none',
      });

      res.status(403).json({
        status: 'error',
        message: 'Invalid registration key',
      });
      return;
    }

    next();
  };
}
