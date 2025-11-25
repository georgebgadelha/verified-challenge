/**
 * Authentication controllers
 * Handle user registration and login requests
 */

import type { Request, Response, NextFunction } from 'express';
import * as authService from '../services/auth.service.js';
import type { RegisterDTO, LoginDTO } from '../types/auth.types.js';
import { logger } from '../middleware/logger.middleware.js';

/**
 * Register new user controller
 * @param req - Express request containing RegisterDTO in body
 * @param res - Express response with AuthResponse
 * @param next - Express next function for error handling
 */
export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data: RegisterDTO = req.body;

    logger.debug('Register controller called', {
      requestId: (req as any).requestId,
      email: data.email,
      role: data.role || 'CUSTOMER',
    });

    const result = await authService.register(data);

    res.status(201).json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Login user controller
 * @param req - Express request containing LoginDTO in body
 * @param res - Express response with AuthResponse
 * @param next - Express next function for error handling
 */
export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data: LoginDTO = req.body;

    logger.debug('Login controller called', {
      requestId: (req as any).requestId,
      email: data.email,
    });

    const result = await authService.login(data);

    res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
