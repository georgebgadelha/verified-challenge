/**
 * Swagger/OpenAPI configuration
 * Generates API documentation from JSDoc comments and route definitions
 */

import swaggerJsdoc from 'swagger-jsdoc';

/**
 * Swagger JSDoc options
 */
const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Order Management System API',
      version: '1.0.0',
      description: 'RESTful API for managing orders with JWT authentication and role-based access control',
      contact: {
        name: 'API Support',
        email: 'support@example.com',
      },
      license: {
        name: 'ISC',
        url: 'https://opensource.org/licenses/ISC',
      },
    },
    servers: [
      {
        url: 'http://localhost:3000/api/v1',
        description: 'Development server - API v1',
      },
      {
        url: 'http://localhost:3000',
        description: 'Development server - Base URL',
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter JWT token obtained from /auth/login or /auth/register',
        },
        RegistrationKey: {
          type: 'apiKey',
          in: 'header',
          name: 'X-Registration-Key',
          description: 'Registration key required for user registration',
        },
      },
      schemas: {
        // Authentication Schemas
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: {
              type: 'string',
              format: 'email',
              example: 'admin@example.com',
            },
            password: {
              type: 'string',
              minLength: 8,
              maxLength: 100,
              example: 'admin123',
            },
          },
        },
        RegisterRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: {
              type: 'string',
              format: 'email',
              example: 'newuser@example.com',
            },
            password: {
              type: 'string',
              minLength: 8,
              maxLength: 100,
              example: 'securePassword123',
            },
            role: {
              type: 'string',
              enum: ['CUSTOMER', 'ADMIN'],
              default: 'CUSTOMER',
              example: 'CUSTOMER',
            },
          },
        },
        AuthResponse: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              example: 'success',
            },
            data: {
              type: 'object',
              properties: {
                user: {
                  $ref: '#/components/schemas/User',
                },
                token: {
                  type: 'string',
                  example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                },
              },
            },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '123e4567-e89b-12d3-a456-426614174000',
            },
            email: {
              type: 'string',
              format: 'email',
              example: 'user@example.com',
            },
            role: {
              type: 'string',
              enum: ['CUSTOMER', 'ADMIN'],
              example: 'CUSTOMER',
            },
          },
        },
        // Order Schemas
        OrderItem: {
          type: 'object',
          required: ['productId', 'quantity'],
          properties: {
            productId: {
              type: 'string',
              format: 'uuid',
              example: '123e4567-e89b-12d3-a456-426614174000',
            },
            quantity: {
              type: 'integer',
              minimum: 1,
              example: 2,
            },
          },
        },
        CreateOrderRequest: {
          type: 'object',
          required: ['items'],
          properties: {
            customerId: {
              type: 'string',
              format: 'uuid',
              description: 'Required for ADMIN role, ignored for CUSTOMER role (uses JWT user.id)',
              example: '123e4567-e89b-12d3-a456-426614174000',
            },
            items: {
              type: 'array',
              minItems: 1,
              maxItems: 50,
              items: {
                $ref: '#/components/schemas/OrderItem',
              },
            },
          },
        },
        UpdateOrderStatusRequest: {
          type: 'object',
          required: ['status'],
          properties: {
            status: {
              type: 'string',
              enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED'],
              example: 'PROCESSING',
            },
          },
        },
        OrderResponse: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '123e4567-e89b-12d3-a456-426614174000',
            },
            customerId: {
              type: 'string',
              format: 'uuid',
              example: '123e4567-e89b-12d3-a456-426614174000',
            },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: {
                    type: 'string',
                    format: 'uuid',
                  },
                  name: {
                    type: 'string',
                    example: 'Wireless Mouse',
                  },
                  quantity: {
                    type: 'integer',
                    example: 2,
                  },
                  price: {
                    type: 'number',
                    format: 'decimal',
                    example: 29.99,
                  },
                },
              },
            },
            totalAmount: {
              type: 'number',
              format: 'decimal',
              example: 149.97,
            },
            status: {
              type: 'string',
              enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED'],
              example: 'PENDING',
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              example: '2025-11-24T18:00:00.000Z',
            },
            updatedAt: {
              type: 'string',
              format: 'date-time',
              example: '2025-11-24T18:00:00.000Z',
            },
          },
        },
        Error: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              example: 'error',
            },
            message: {
              type: 'string',
              example: 'Error message',
            },
            errors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  field: {
                    type: 'string',
                  },
                  message: {
                    type: 'string',
                  },
                },
              },
            },
          },
        },
      },
    },
    tags: [
      {
        name: 'Authentication',
        description: 'User authentication and registration endpoints',
      },
      {
        name: 'Orders',
        description: 'Order management endpoints (requires authentication)',
      },
      {
        name: 'Health',
        description: 'API health check',
      },
    ],
  },
  // This works in both development (TS files) and Docker (compiled JS files)
  apis: [
    './src/routes/*.ts',
    './src/index.ts',
    './dist/routes/*.js',
    './dist/index.js',
  ],
};

/**
 * Generated Swagger specification object
 */
export const swaggerSpec = swaggerJsdoc(options);
