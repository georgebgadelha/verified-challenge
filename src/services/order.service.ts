/**
 * Order service - Business logic for Order Management System
 * Handles order creation, retrieval, status updates, and cancellation
 * Implements stock management and order status state machine
 */

import { OrderStatus, Prisma } from '@prisma/client';
import type { CreateOrderDTO } from '../types/order.types.js';
import { prisma } from '../infrastructure/database.js';
import { logger } from '../middleware/logger.middleware.js';
import { NotFoundError, BusinessRuleError } from '../errors/custom-errors.js';

/**
 * Calculate total amount from order items
 * @param items Array of order items with product data
 * @returns Total amount (sum of quantity * price for all items)
 */
export function calculateTotalAmount(items: Array<{ quantity: number; price: Prisma.Decimal | number }>): Prisma.Decimal {
  const total = items.reduce((sum, item) => {
    const price = item.price instanceof Prisma.Decimal ? item.price.toNumber() : Number(item.price);
    return sum + item.quantity * price;
  }, 0);
  return new Prisma.Decimal(total);
}

/**
 * Valid order status transitions
 * Defines the state machine for order status changes
 * Business rule: Only PENDING orders can be cancelled
 */
const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  [OrderStatus.PROCESSING]: [OrderStatus.COMPLETED], // Cannot cancel once processing
  [OrderStatus.COMPLETED]: [], // Terminal state - no transitions allowed
  [OrderStatus.CANCELLED]: [], // Terminal state - no transitions allowed
};

/**
 * Validate if a status transition is allowed
 * @param currentStatus Current order status
 * @param newStatus Desired new status
 * @returns true if transition is valid, false otherwise
 */
export function validateStatusTransition(
  currentStatus: OrderStatus,
  newStatus: OrderStatus
): boolean {
  const allowedTransitions = VALID_TRANSITIONS[currentStatus];
  return allowedTransitions.includes(newStatus);
}

/**
 * Get error message for invalid status transition
 * @param currentStatus Current order status
 * @param newStatus Desired new status
 * @returns Human-readable error message
 */
export function getStatusTransitionError(
  currentStatus: OrderStatus,
  newStatus: OrderStatus
): string {
  const allowedTransitions = VALID_TRANSITIONS[currentStatus];

  if (allowedTransitions.length === 0) {
    return `Cannot change status from ${currentStatus}.`;
  }

  return `Cannot transition from ${currentStatus} to ${newStatus}.`;
}

/**
 * Create a new order with stock validation and reservation
 * Uses database transaction with optimistic locking to prevent race conditions
 * @param data Order creation data
 * @returns Created order with items and product details
 * @throws NotFoundError if product not found
 * @throws BusinessRuleError if insufficient stock
 */
export async function createOrder(data: CreateOrderDTO) {
  logger.info('Creating new order', {
    customerId: data.customerId,
    itemsCount: data.items.length,
  });

  logger.debug('Order creation started', {
    customerId: data.customerId,
    items: data.items.map(item => ({
      productId: item.productId,
      quantity: item.quantity,
    })),
  });

  const order = await prisma.$transaction(
    async (transactionClient) => {
      const orderItemsWithPrices: Array<{ productId: string; quantity: number; price: Prisma.Decimal; name: string }> = [];

      for (const item of data.items) {
        // Fetch product with current stock
        const product = await transactionClient.product.findUnique({
          where: { id: item.productId },
        });

        if (!product) {
          throw new NotFoundError(`Product ${item.productId} not found`);
        }

        // Check if sufficient stock is available
        if (product.stock < item.quantity) {
          throw new BusinessRuleError(
            `Insufficient stock for ${product.name}. Available: ${product.stock}, Requested: ${item.quantity}`
          );
        }

        // Optimistic locking: Decrement stock only if it's still >= requested quantity
        // This prevents overselling even if two transactions read the same stock value
        const updateResult = await transactionClient.product.updateMany({
          where: {
            id: item.productId,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });

        // If no rows were updated, another transaction changed the stock
        if (updateResult.count === 0) {
          throw new BusinessRuleError(
            `Stock changed for ${product.name}. Please retry your order.`
          );
        }

        // Store item data with snapshot of current price
        orderItemsWithPrices.push({
          productId: product.id,
          quantity: item.quantity,
          price: product.price,
          name: product.name,
        });

        logger.debug('Stock reserved for product', {
          productId: product.id,
          productName: product.name,
          quantity: item.quantity,
          remainingStock: product.stock - item.quantity,
        });
      }

      // Step 2: Calculate total amount from reserved items
      const totalAmount = calculateTotalAmount(orderItemsWithPrices);

      // Step 3: Create order with all items in single operation
      const createdOrder = await transactionClient.order.create({
        data: {
          customerId: data.customerId,
          totalAmount,
          status: OrderStatus.PENDING,
          items: {
            create: orderItemsWithPrices.map((item) => ({
              productId: item.productId,
              name: item.name,
              quantity: item.quantity,
              price: item.price,
            })),
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      return createdOrder;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 5000, // Maximum time to wait for transaction to start (5 seconds)
      timeout: 10000, // Maximum time for transaction to complete (10 seconds)
    }
  );

  logger.info('Order created successfully', {
    orderId: order.id,
    status: order.status,
    totalAmount: Number(order.totalAmount),
  });

  return order;
}

/**
 * Get all orders with optional status filtering and customer restriction
 * Supports cursor-based pagination for efficient large dataset handling
 * @param status Optional status filter
 * @param customerId Optional customer ID filter (for RBAC - CUSTOMER role)
 * @param cursor Optional cursor (order ID) for pagination
 * @param limit Number of items per page (default: 20, max: 100)
 * @returns Paginated orders with items and pagination metadata
 */
export async function getAllOrders(
  status?: OrderStatus,
  customerId?: string,
  cursor?: string,
  limit: number = 20
) {
  const where: Prisma.OrderWhereInput = {};
  
  if (status) {
    where.status = status;
  }
  
  if (customerId) {
    where.customerId = customerId;
  }

  logger.debug('Fetching orders with pagination', {
    status,
    customerId: customerId || 'all',
    cursor: cursor || 'none',
    limit,
  });

  // Fetch one extra item to determine if there are more results
  const orders = await prisma.order.findMany({
    take: limit + 1,
    ...(cursor && {
      cursor: { id: cursor },
      skip: 1, // Skip the cursor itself
    }),
    where,
    include: {
      items: {
        include: {
          product: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  const hasMore = orders.length > limit;
  const items = hasMore ? orders.slice(0, limit) : orders;
  const nextCursor = hasMore && items.length > 0 ? items[items.length - 1]!.id : null;

  logger.debug('Orders fetched successfully', {
    itemsReturned: items.length,
    hasMore,
    nextCursor: nextCursor || 'none',
  });

  return { items, nextCursor, hasMore };
}

/**
 * Get order by ID
 * @param id Order ID
 * @returns Order with items or null if not found
 */
export async function getOrderById(id: string) {
  logger.debug('Fetching order by ID', {
    orderId: id,
  });

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          product: true,
        },
      },
    },
  });

  return order;
}

/**
 * Update order status with transition validation
 * @param id Order ID
 * @param newStatus New status
 * @returns Updated order with items
 * @throws NotFoundError if order not found
 * @throws BusinessRuleError if transition invalid
 */
export async function updateOrderStatus(id: string, newStatus: OrderStatus) {
  logger.debug('Status update request received', {
    orderId: id,
    newStatus,
  });

  // Get current order
  const order = await prisma.order.findUnique({
    where: { id },
  });

  if (!order) {
    logger.warn('Order not found for status update', { orderId: id });
    throw new NotFoundError('Order not found');
  }

  if (!validateStatusTransition(order.status, newStatus)) {
    const errorMessage = getStatusTransitionError(order.status, newStatus);
    logger.warn('Invalid status transition attempted', {
      orderId: id,
      currentStatus: order.status,
      requestedStatus: newStatus,
    });
    throw new BusinessRuleError(errorMessage);
  }

  logger.info('Updating order status', {
    orderId: id,
    from: order.status,
    to: newStatus,
  });

  const updatedOrder = await prisma.order.update({
    where: { id },
    data: {
      status: newStatus,
    },
    include: {
      items: {
        include: {
          product: true,
        },
      },
    },
  });

  logger.info('Order status updated successfully', {
    orderId: id,
    newStatus,
  });

  return updatedOrder;
}

/**
 * Cancel order (only if status is PENDING)
 * Restores product stock when order is cancelled
 * @param id Order ID
 * @returns Cancelled order with items
 * @throws NotFoundError if order not found
 * @throws BusinessRuleError if cannot be cancelled
 */
export async function cancelOrder(id: string) {
  logger.debug('Cancel order request received', {
    orderId: id,
  });

  const cancelledOrder = await prisma.$transaction(
    async (transactionClient) => {
      // Get current order with items
      const order = await transactionClient.order.findUnique({
        where: { id },
        include: {
          items: true,
        },
      });

      if (!order) {
        logger.warn('Order not found for cancellation', { orderId: id });
        throw new NotFoundError('Order not found');
      }

      // Only PENDING orders can be cancelled via DELETE endpoint
      if (order.status !== OrderStatus.PENDING) {
        logger.warn('Attempted to cancel non-pending order', {
          orderId: id,
          currentStatus: order.status,
        });
        throw new BusinessRuleError(
          `Cannot cancel order with status ${order.status}. Only PENDING orders can be cancelled.`
        );
      }

      logger.info('Cancelling order', { orderId: id });

      // Restore stock for all items in the order
      for (const item of order.items) {
        await transactionClient.product.update({
          where: { id: item.productId },
          data: {
            stock: { increment: item.quantity },
          },
        });

        logger.debug('Stock restored for product', {
          productId: item.productId,
          quantity: item.quantity,
        });
      }

      const cancelled = await transactionClient.order.update({
        where: { id },
        data: {
          status: OrderStatus.CANCELLED,
          // updatedAt is automatically updated by Prisma's @updatedAt directive
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      return cancelled;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 5000,
      timeout: 10000,
    }
  );

  logger.info('Order cancelled successfully', { orderId: id });
  
  return cancelledOrder;
}
