/**
 * Authentication and authorization type definitions
 */

import type { UserRole } from '@prisma/client';

/**
 * Registration request payload
 */
export interface RegisterDTO {
  email: string;
  password: string;
  role?: UserRole; // Optional, defaults to CUSTOMER
}

/**
 * Login request payload
 */
export interface LoginDTO {
  email: string;
  password: string;
}

/**
 * JWT payload structure
 */
export interface JWTPayload {
  id: string;
  email: string;
  role: UserRole;
}

/**
 * Authentication response
 */
export interface AuthResponse {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
  token: string;
}

/**
 * Express Request with authenticated user
 * Extended by authentication middleware
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}
