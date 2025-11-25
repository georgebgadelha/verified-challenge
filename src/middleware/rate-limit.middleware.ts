/**
 * Rate limiting middleware configuration
 * Implements tiered rate limiting strategy for different endpoints
 */

import rateLimit from 'express-rate-limit';

/**
 * Stricter rate limiter specifically for login endpoint
 * Extra protection against credential stuffing attacks
 * 5 requests per 15 minutes per IP
 */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: {
    status: 'error',
    message: 'Too many login attempts. Please try again in 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Rate limiter for registration endpoint
 * Prevents mass account creation
 * 3 requests per 15 minutes per IP
 */
export const registerRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 3,
  message: {
    status: 'error',
    message: 'Too many registration attempts. Please try again in 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Moderate rate limiter for order management endpoints
 * Allows normal usage while preventing abuse
 * 100 requests per 15 minutes per authenticated user (or IP if not authenticated)
 * 
 * Uses hybrid key: user ID for authenticated requests, default IP handling for others
 */
export const orderRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: {
    status: 'error',
    message: 'Too many requests. Please try again in 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  keyGenerator: (req: any) => req.user?.id ? `user:${req.user.id}` : req.ip,
  validate: { keyGeneratorIpFallback: false }, // Disable IPv6 validation since we're just passing through req.ip
});

/**
 * Global rate limiter as a safety net
 * Catches any endpoint not covered by specific limiters
 * 200 requests per 15 minutes per IP
 */
export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  message: {
    status: 'error',
    message: 'Too many requests from this IP. Please try again in 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  // Skip health check and documentation endpoints
  skip: (req) => {
    return req.path === '/health' || req.path.startsWith('/api-docs');
  },
});
