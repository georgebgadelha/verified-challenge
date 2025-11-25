/**
 * Custom error classes for application-specific errors
 */

/**
 * Base application error class
 */
export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public isOperational = true
  ) {
    super(message);
    Object.setPrototypeOf(this, AppError.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Not found error (404)
 */
export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(404, message);
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

/**
 * Business rule error (400)
 */
export class BusinessRuleError extends AppError {
  constructor(message: string) {
    super(400, message);
    Object.setPrototypeOf(this, BusinessRuleError.prototype);
  }
}
