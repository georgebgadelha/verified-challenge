/**
 * Order controllers
 * Handle all order management operations with RBAC
 */

import type { Request, Response, NextFunction } from 'express';
import * as orderService from '../services/order.service.js';
import { mapOrderToResponse, mapOrdersToResponse } from '../mappers/order.mapper.js';
import type { UpdateOrderStatusDTO, OrderQueryDTO } from '../types/order.types.js';
import { logger } from '../middleware/logger.middleware.js';

/**
 * Create a new order controller
 * CUSTOMER role: customerId automatically set from authenticated user
 * ADMIN role: must provide customerId in request body
 * @param req - Express request with authenticated user and CreateOrderDTO
 * @param res - Express response with OrderResponseDTO
 * @param next - Express next function for error handling
 */
export async function createOrderController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!; // Guaranteed by authenticate() middleware
    const { items, customerId: bodyCustomerId } = req.body;

    logger.debug('Create order request', {
      requestId: (req as any).requestId,
      userId: user.id,
      userRole: user.role,
      itemsCount: items?.length || 0,
    });

    // Determine customerId based on role
    const customerId = user.role === 'ADMIN' 
      ? bodyCustomerId  // Admin uses customerId from body
      : user.id;        // Customer uses their own ID

    // Validation for Admin
    if (user.role === 'ADMIN' && !customerId) {
      res.status(400).json({
        status: 'error',
        message: 'Admin must provide customerId in request body',
      });
      return;
    }

    // Create order using service
    const order = await orderService.createOrder({ customerId, items });

    // Map to response DTO
    const response = mapOrderToResponse(order);

    res.status(201).json({
      status: 'success',
      data: response,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get all orders controller with optional status filter
 * CUSTOMER role: returns only their own orders
 * ADMIN role: returns all orders from all customers
 * Supports cursor-based pagination
 * @param req - Express request with authenticated user and optional query params
 * @param res - Express response with paginated OrderResponseDTO array
 * @param next - Express next function for error handling
 */
export async function getAllOrdersController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!; // Guaranteed by authenticate() middleware
    const { status, cursor, limit } = req.query as OrderQueryDTO;

    // Ensure limit is a number (Zod coerces it, but we need to extract the validated value)
    const limitNum = typeof limit === 'number' ? limit : (limit ? Number(limit) : 20);

    logger.debug('Get all orders request', {
      requestId: (req as any).requestId,
      userId: user.id,
      userRole: user.role,
      status: status || 'all',
      cursor: cursor || 'none',
      limit: limitNum,
    });

    // Determine customerId filter based on role
    const customerIdFilter = user.role === 'CUSTOMER' ? user.id : undefined;

    // Get orders using service with pagination
    const result = await orderService.getAllOrders(
      status,
      customerIdFilter,
      cursor,
      limitNum
    );

    // Map to response DTOs
    const response = mapOrdersToResponse(result.items);

    res.status(200).json({
      status: 'success',
      data: response,
      pagination: {
        nextCursor: result.nextCursor,
        hasMore: result.hasMore,
        count: response.length,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get order by ID controller
 * CUSTOMER role: can only view their own orders
 * ADMIN role: can view any order
 * @param req - Express request with authenticated user and order ID param
 * @param res - Express response with OrderResponseDTO
 * @param next - Express next function for error handling
 */
export async function getOrderByIdController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!; // Guaranteed by authenticate() middleware
    const { id } = req.params as { id: string };

    logger.debug('Get order by ID request', {
      requestId: (req as any).requestId,
      userId: user.id,
      userRole: user.role,
      orderId: id,
    });

    // Get order using service
    const order = await orderService.getOrderById(id);

    if (!order) {
      res.status(404).json({
        status: 'error',
        message: 'Order not found',
      });
      return;
    }

    // RBAC: Customer can only access their own orders
    if (user.role === 'CUSTOMER' && order.customerId !== user.id) {
      res.status(403).json({
        status: 'error',
        message: 'Access denied: You can only view your own orders',
      });
      return;
    }

    // Map to response DTO
    const response = mapOrderToResponse(order);

    res.status(200).json({
      status: 'success',
      data: response,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update order status controller
 * CUSTOMER role: can only update their own orders
 * ADMIN role: can update any order
 * @param req - Express request with authenticated user, order ID, and status
 * @param res - Express response with updated OrderResponseDTO
 * @param next - Express next function for error handling
 */
export async function updateOrderStatusController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!; // Guaranteed by authenticate() middleware
    const { id } = req.params as { id: string };
    const { status }: UpdateOrderStatusDTO = req.body;

    logger.debug('Update order status request', {
      requestId: (req as any).requestId,
      userId: user.id,
      userRole: user.role,
      orderId: id,
      newStatus: status,
    });

    // Get order to verify ownership
    const existingOrder = await orderService.getOrderById(id);
    if (!existingOrder) {
      res.status(404).json({
        status: 'error',
        message: 'Order not found',
      });
      return;
    }

    // RBAC: Customer can only update their own orders
    if (user.role === 'CUSTOMER' && existingOrder.customerId !== user.id) {
      res.status(403).json({
        status: 'error',
        message: 'Access denied: You can only update your own orders',
      });
      return;
    }

    // Update order status using service
    const order = await orderService.updateOrderStatus(id, status);

    // Map to response DTO
    const response = mapOrderToResponse(order);

    res.status(200).json({
      status: 'success',
      data: response,
      message: `Order status updated to ${status}`,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cancel order controller (only if status is PENDING)
 * CUSTOMER role: can only cancel their own orders
 * ADMIN role: can cancel any order
 * @param req - Express request with authenticated user and order ID param
 * @param res - Express response with cancelled OrderResponseDTO
 * @param next - Express next function for error handling
 */
export async function cancelOrderController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!; // Guaranteed by authenticate() middleware
    const { id } = req.params as { id: string };

    logger.debug('Cancel order request', {
      requestId: (req as any).requestId,
      userId: user.id,
      userRole: user.role,
      orderId: id,
    });

    // Get order to verify ownership
    const existingOrder = await orderService.getOrderById(id);
    if (!existingOrder) {
      res.status(404).json({
        status: 'error',
        message: 'Order not found',
      });
      return;
    }

    // RBAC: Customer can only cancel their own orders
    if (user.role === 'CUSTOMER' && existingOrder.customerId !== user.id) {
      res.status(403).json({
        status: 'error',
        message: 'Access denied: You can only cancel your own orders',
      });
      return;
    }

    // Cancel order using service
    const order = await orderService.cancelOrder(id);

    // Map to response DTO
    const response = mapOrderToResponse(order);

    res.status(200).json({
      status: 'success',
      data: response,
      message: 'Order cancelled successfully',
    });
  } catch (error) {
    next(error);
  }
}
