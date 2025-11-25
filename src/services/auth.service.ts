/**
 * Authentication service
 * Handles user registration, login, and JWT token generation
 */

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../infrastructure/database.js';
import type { RegisterDTO, LoginDTO, JWTPayload, AuthResponse } from '../types/auth.types.js';
import { BusinessRuleError, NotFoundError } from '../errors/custom-errors.js';
import { logger } from '../middleware/logger.middleware.js';

const SALT_ROUNDS = 10;
const JWT_EXPIRATION = '24h';

/**
 * Hash password using bcrypt
 * @param password - Plain text password to hash
 * @returns Hashed password
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compare password with hash
 * @param password - Plain text password
 * @param hash - Hashed password to compare against
 * @returns True if password matches, false otherwise
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generate JWT token for user
 * @param payload - JWT payload containing user id, email, and role
 * @returns Signed JWT token
 * @throws Error if JWT_SECRET environment variable is not set
 */
export function generateToken(payload: JWTPayload): string {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is not set');
  }

  return jwt.sign(payload, jwtSecret, {
    expiresIn: JWT_EXPIRATION,
  });
}

/**
 * Register new user
 * @param data - Registration data (email, password, optional role)
 * @returns Authentication response with user data and JWT token
 * @throws BusinessRuleError if email already exists
 */
export async function register(data: RegisterDTO): Promise<AuthResponse> {
  logger.info('Registering new user', { email: data.email, role: data.role || 'CUSTOMER' });

  logger.debug('Registration request received', {
    email: data.email,
    role: data.role || 'CUSTOMER',
  });

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (existingUser) {
    logger.warn('Registration failed - email already exists', { email: data.email });
    throw new BusinessRuleError('Email already registered');
  }

  const passwordHash = await hashPassword(data.password);

  const user = await prisma.user.create({
    data: {
      email: data.email,
      passwordHash,
      role: data.role || 'CUSTOMER',
    },
  });

  logger.info('User registered successfully', { userId: user.id, email: user.email, role: user.role });

  logger.debug('Generating JWT token for new user', {
    userId: user.id,
    role: user.role,
  });

  const token = generateToken({
    id: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    token,
  };
}

/**
 * Login user
 * @param data - Login credentials (email and password)
 * @returns Authentication response with user data and JWT token
 * @throws NotFoundError if user not found
 * @throws BusinessRuleError if password is invalid
 */
export async function login(data: LoginDTO): Promise<AuthResponse> {
  logger.info('Login attempt', { email: data.email });

  logger.debug('Login request received', {
    email: data.email,
  });

  const user = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (!user) {
    logger.warn('Login failed - user not found', { email: data.email });
    throw new NotFoundError('Invalid email or password');
  }

  const isValidPassword = await comparePassword(data.password, user.passwordHash);

  if (!isValidPassword) {
    logger.warn('Login failed - invalid password', { email: data.email });
    throw new BusinessRuleError('Invalid email or password');
  }

  logger.info('Login successful', { userId: user.id, email: user.email });

  const token = generateToken({
    id: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    token,
  };
}
