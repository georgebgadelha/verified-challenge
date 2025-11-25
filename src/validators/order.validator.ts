// Zod validation schemas for Order Management System

import { z } from 'zod';
import { OrderStatus } from '@prisma/client';

/**
 * Validation schema for order items
 */
export const OrderItemSchema = z.object({
  productId: z.uuid({ message: 'Invalid product ID format' }),
  quantity: z.number().int().positive('Quantity must be a positive integer'),
});

/**
 * Validation schema for creating orders
 * customerId is optional:
 * - CUSTOMER role: uses JWT user.id from req.user
 * - ADMIN role: must provide customerId in request body
 */
export const CreateOrderSchema = z.object({
  customerId: z.string().min(1, 'Customer ID is required').optional(),
  items: z
    .array(OrderItemSchema)
    .min(1, 'At least one item is required')
    .max(50, 'Maximum 50 items per order'),
});

/**
 * Validation schema for updating order status
 */
export const UpdateOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus, {
    message: 'Invalid order status',
  }),
});

/**
 * Validation schema for order ID parameter (UUID validation)
 */
export const OrderIdParamSchema = z.object({
  id: z.uuid({ message: 'Invalid order ID format' }),
});

/**
 * Validation schema for order query parameters
 */
export const OrderQuerySchema = z.object({
  status: z.nativeEnum(OrderStatus).optional(),
  cursor: z.uuid({ message: 'Invalid cursor format' }).optional(),
  limit: z.coerce.number().int().positive().max(100, 'Maximum 100 items per page').optional(),
});